import {
  AudienceType,
  UserDataFunctions,
  type RayfinContext,
} from '@microsoft/fabric-user-data-functions';
import sql from 'mssql';

const SQL_SERVER =
  'r3meomhomnauha5dgcdmmiyiey-ukyd336b264utl5yvqnnxbkvja.database.fabric.microsoft.com';
// Fabric SQL database name = <item name>-<item id> (see rayfin connector gamedb / connection strings)
const SQL_DATABASE = 'WS_Benito_App-78b29402-3d27-4854-80af-61968555d37f';
const THROW_COUNT = 20;

interface ThrowRecord {
  throwNo: number;
  angle: number;
  speed: number;
  wind: number;
  choc: boolean;
  caught: boolean;
  kid: number;
  endX: number;
  endY: number;
  flightMs: number;
}

function isThrowRecord(value: unknown): value is ThrowRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    Number.isInteger(record.throwNo) &&
    typeof record.angle === 'number' &&
    Number.isInteger(record.speed) &&
    [-180, -120, -60, 0, 60, 120, 180].includes(Number(record.wind)) &&
    typeof record.choc === 'boolean' &&
    typeof record.caught === 'boolean' &&
    Number.isInteger(record.kid) &&
    Number.isInteger(record.endX) &&
    Number.isInteger(record.endY) &&
    Number.isInteger(record.flightMs)
  );
}

function validateRun(
  playerName: string,
  score: number,
  throws: number,
  catches: number,
  chocolateCatches: number,
  bestStreak: number,
  startedAt: string,
  throwsJson: string
): ThrowRecord[] {
  if (!playerName.trim() || playerName.trim().length > 24) {
    throw new Error('Player name must be between 1 and 24 characters.');
  }
  if (
    !Number.isInteger(score) ||
    !Number.isInteger(throws) ||
    throws !== THROW_COUNT ||
    !Number.isInteger(catches) ||
    catches < 0 ||
    catches > throws ||
    !Number.isInteger(chocolateCatches) ||
    chocolateCatches < 0 ||
    chocolateCatches > catches ||
    !Number.isInteger(bestStreak) ||
    bestStreak < 0 ||
    bestStreak > catches
  ) {
    throw new Error('The run summary is not valid.');
  }
  if (
    typeof startedAt !== 'string' ||
    !Number.isFinite(Date.parse(startedAt)) ||
    typeof throwsJson !== 'string' ||
    throwsJson.length > 30_000
  ) {
    throw new Error('The throw log is not valid.');
  }

  let log: unknown;
  try {
    log = JSON.parse(throwsJson);
  } catch {
    throw new Error('The throw log is not valid JSON.');
  }
  if (
    !Array.isArray(log) ||
    log.length !== THROW_COUNT ||
    !log.every(isThrowRecord) ||
    new Set(log.map((entry) => (entry as ThrowRecord).throwNo)).size !==
      THROW_COUNT
  ) {
    throw new Error('The throw log must contain all 20 throws.');
  }

  let computedScore = 0;
  let streak = 0;
  let computedBestStreak = 0;
  for (const entry of log) {
    if (
      entry.angle < -180 ||   // a throw aimed downwards has a negative angle
      entry.angle > 180 ||
      entry.speed < 0 ||
      entry.speed > 2_000 ||
      entry.kid < 0 ||
      entry.kid > 3 ||
      entry.endX < -30 ||
      entry.endX > 990 ||
      entry.endY < 0 ||
      entry.endY > 560 ||
      entry.flightMs < 0 ||
      entry.flightMs > 60_000
    ) {
      throw new Error('The throw log contains an invalid throw.');
    }

    if (entry.caught) {
      streak += 1;
      computedBestStreak = Math.max(computedBestStreak, streak);
      computedScore +=
        (10 + Math.min(25, 5 * (streak - 1))) * (entry.choc ? 3 : 1);
    } else {
      streak = 0;
    }
  }

  const computedCatches = log.filter((entry) => entry.caught).length;
  const computedChocolateCatches = log.filter(
    (entry) => entry.caught && entry.choc
  ).length;
  if (
    !log.some((entry) => entry.choc) ||
    computedScore !== score ||
    computedCatches !== catches ||
    computedChocolateCatches !== chocolateCatches ||
    computedBestStreak !== bestStreak
  ) {
    throw new Error('The run summary does not match the throw log.');
  }

  return log;
}

function sqlFailureCode(error: unknown) {
  if (typeof error !== 'object' || error === null) return 'SQL_ERROR_UNKNOWN';
  const value = error as {
    code?: unknown;
    message?: unknown;
    number?: unknown;
  };
  if (
    typeof value.message === 'string' &&
    value.message.includes("No token available for audience 'Sql'")
  ) {
    return 'SQL_TOKEN_UNAVAILABLE';
  }
  switch (value.number) {
    case 229:
      return 'SQL_EXECUTE_DENIED';
    case 2812:
      return 'SQL_PROCEDURE_NOT_FOUND';
    case 916:
    case 4060:
      return 'SQL_DATABASE_ACCESS_DENIED';
    case 18456:
    case 33134:
      return 'SQL_AUTHENTICATION_FAILED';
    default:
      return typeof value.number === 'number' && Number.isInteger(value.number)
        ? `SQL_ERROR_${value.number}`
        : typeof value.code === 'string' &&
            /^[A-Za-z0-9_-]{1,48}$/.test(value.code)
          ? `SQL_ERROR_${value.code}`
          : 'SQL_ERROR_UNKNOWN';
  }
}

const udf = new UserDataFunctions();

udf.func(
  'saveGameRun',
  async (
    playerName: string,
    score: number,
    throws: number,
    catches: number,
    chocolateCatches: number,
    bestStreak: number,
    startedAt: string,
    throwsJson: string,
    ctx: RayfinContext<Record<string, never>, AudienceType.Sql>
  ): Promise<{ saved: true } | { saved: false; code: string }> => {
    const log = validateRun(
      playerName,
      score,
      throws,
      catches,
      chocolateCatches,
      bestStreak,
      startedAt,
      throwsJson
    );
    const playerEmail = ctx.getClaims().email;
    if (!playerEmail || playerEmail.length > 256) {
      throw new Error('Your signed-in account does not have a usable email.');
    }

    let pool: sql.ConnectionPool | undefined;
    try {
      pool = new sql.ConnectionPool({
        server: SQL_SERVER,
        database: SQL_DATABASE,
        options: { encrypt: true, trustServerCertificate: false },
        authentication: {
          type: 'azure-active-directory-access-token',
          options: { token: ctx.Tokens.Sql },
        },
      });
      await pool.connect();
      await pool
        .request()
        .input('PlayerName', sql.NVarChar(24), playerName.trim())
        .input('PlayerEmail', sql.NVarChar(256), playerEmail)
        .input('Score', sql.Int, score)
        .input('Throws', sql.Int, throws)
        .input('Catches', sql.Int, catches)
        .input('ChocolateCatches', sql.Int, chocolateCatches)
        .input('BestStreak', sql.Int, bestStreak)
        .input('StartedAt', sql.DateTime2, new Date(startedAt))
        .input('ThrowsJson', sql.NVarChar(sql.MAX), JSON.stringify(log))
        .execute('game.usp_SaveRun');
      return { saved: true };
    } catch (error) {
      console.error('saveGameRun SQL operation failed:', error);
      return { saved: false, code: sqlFailureCode(error) };
    } finally {
      if (pool?.connected) {
        try {
          await pool.close();
        } catch (error) {
          console.error('saveGameRun connection cleanup failed:', error);
        }
      }
    }
  },
  []
);

/* ---------------------------------------------------------------------------
 * Reading the scoreboard and Piet's analyses
 * The app reads through these functions instead of the gamedb connector: the
 * connector's GraphQL schema was never applied to the app backend ("No schema
 * document exists for this artifact"), while this direct SQL connection works.
 * ------------------------------------------------------------------------- */

type SqlCtx = RayfinContext<Record<string, never>, AudienceType.Sql>;

/** Open a connection to the game database with the app identity's SQL token. */
async function openPool(ctx: SqlCtx): Promise<sql.ConnectionPool> {
  const pool = new sql.ConnectionPool({
    server: SQL_SERVER,
    database: SQL_DATABASE,
    options: { encrypt: true, trustServerCertificate: false },
    authentication: {
      type: 'azure-active-directory-access-token',
      options: { token: ctx.Tokens.Sql },
    },
  });
  await pool.connect();
  return pool;
}

/** Close a pool without letting a cleanup error hide the real result. */
async function closePool(pool: sql.ConnectionPool | undefined): Promise<void> {
  if (pool?.connected) {
    try {
      await pool.close();
    } catch (error) {
      console.error('Connection cleanup failed:', error);
    }
  }
}

/** Dates travel to the browser as ISO strings. */
function iso(value: unknown): string {
  return value instanceof Date ? value.toISOString() : String(value ?? '');
}

/** Numbers from SQL (INT, DECIMAL) as plain numbers; NULL stays null. */
function num(value: unknown): number | null {
  return value === null || value === undefined ? null : Number(value);
}

udf.func(
  'loadScoreboard',
  async (
    highScoreLimit: number,
    ctx: SqlCtx
  ): Promise<
    | {
        loaded: true;
        totals: {
          runsLogged: number;
          players: number;
          pepernotenThrown: number;
          pepernotenCaught: number;
          chocolateCaught: number;
          catchRatePct: number | null;
          lastRunAt: string | null;
        } | null;
        highScores: { highScoreRank: number; playerName: string; score: number; catches: number; throws: number }[];
        mine: {
          gameRunId: number;
          playerName: string;
          score: number;
          catches: number;
          chocolateCatches: number;
          throws: number;
          bestStreak: number;
          endedAt: string;
          isPersonalBest: number;
        }[];
        recent: { gameRunId: number; playerName: string; score: number; catches: number; throws: number; endedAt: string }[];
      }
    | { loaded: false; code: string }
  > => {
    const limit = Number.isInteger(highScoreLimit) ? Math.min(Math.max(highScoreLimit, 1), 50) : 10;
    const email = ctx.getClaims().email ?? '';
    let pool: sql.ConnectionPool | undefined;
    try {
      pool = await openPool(ctx);
      const [totals, highScores, mine, recent] = await Promise.all([
        pool.request().query(
          `SELECT TOP (1) RunsLogged, Players, PepernotenThrown, PepernotenCaught, ChocolateCaught, CatchRatePct, LastRunAt
             FROM game.vw_RunTotals`
        ),
        pool.request().input('Limit', sql.Int, limit).query(
          `SELECT TOP (@Limit) HighScoreRank, PlayerName, Score, Catches, Throws
             FROM game.vw_HighScore
            ORDER BY HighScoreRank, EndedAt`
        ),
        pool.request().input('Email', sql.NVarChar(256), email).query(
          `SELECT TOP (10) GameRunId, PlayerName, Score, Catches, ChocolateCatches, Throws, BestStreak, EndedAt, IsPersonalBest
             FROM game.vw_PlayerRun
            WHERE PlayerEmail = @Email
            ORDER BY EndedAt DESC`
        ),
        pool.request().query(
          `SELECT TOP (8) GameRunId, PlayerName, Score, Catches, Throws, EndedAt
             FROM game.vw_RecentRun
            ORDER BY EndedAt DESC`
        ),
      ]);
      const t = totals.recordset[0];
      return {
        loaded: true,
        totals: t
          ? {
              runsLogged: Number(t.RunsLogged),
              players: Number(t.Players),
              pepernotenThrown: Number(t.PepernotenThrown),
              pepernotenCaught: Number(t.PepernotenCaught),
              chocolateCaught: Number(t.ChocolateCaught),
              catchRatePct: num(t.CatchRatePct),
              lastRunAt: t.LastRunAt ? iso(t.LastRunAt) : null,
            }
          : null,
        highScores: highScores.recordset.map((r) => ({
          highScoreRank: Number(r.HighScoreRank),
          playerName: String(r.PlayerName),
          score: Number(r.Score),
          catches: Number(r.Catches),
          throws: Number(r.Throws),
        })),
        mine: mine.recordset.map((r) => ({
          gameRunId: Number(r.GameRunId),
          playerName: String(r.PlayerName),
          score: Number(r.Score),
          catches: Number(r.Catches),
          chocolateCatches: Number(r.ChocolateCatches),
          throws: Number(r.Throws),
          bestStreak: Number(r.BestStreak),
          endedAt: iso(r.EndedAt),
          isPersonalBest: Number(r.IsPersonalBest),
        })),
        recent: recent.recordset.map((r) => ({
          gameRunId: Number(r.GameRunId),
          playerName: String(r.PlayerName),
          score: Number(r.Score),
          catches: Number(r.Catches),
          throws: Number(r.Throws),
          endedAt: iso(r.EndedAt),
        })),
      };
    } catch (error) {
      console.error('loadScoreboard SQL operation failed:', error);
      return { loaded: false, code: sqlFailureCode(error) };
    } finally {
      await closePool(pool);
    }
  },
  []
);

udf.func(
  'loadAnalysis',
  async (
    scope: string,
    ctx: SqlCtx
  ): Promise<
    | {
        loaded: true;
        throws: {
          gameThrowId: number;
          gameRunId: number;
          playerName: string;
          endedAt: string;
          throwNo: number;
          angleDeg: number;
          speed: number;
          wind: number;
          windBucket: string;
          windBucketOrder: number;
          isChocolate: boolean;
          isCaught: boolean;
          childNo: number | null;
          childName: string | null;
          endX: number;
          endY: number;
          flightMs: number;
        }[];
        byChild: { scope: string; childNo: number; childName: string; throws: number; catches: number; catchRatePct: number | null }[];
        byWind: { scope: string; windBucketOrder: number; windBucket: string; throws: number; catches: number; catchRatePct: number | null }[];
        runs: {
          gameRunId: number;
          playerName: string;
          score: number;
          catches: number;
          chocolateCatches: number;
          throws: number;
          bestStreak: number;
          endedAt: string;
        }[];
      }
    | { loaded: false; code: string }
  > => {
    const isMine = scope !== 'all';
    const email = ctx.getClaims().email ?? '';
    const scopeValue = isMine ? email : 'Everyone';
    const onlyMine = isMine ? 'WHERE PlayerEmail = @Email' : '';
    let pool: sql.ConnectionPool | undefined;
    try {
      pool = await openPool(ctx);
      const [throwRows, byChild, byWind, runs] = await Promise.all([
        pool.request().input('Email', sql.NVarChar(256), email).query(
          `SELECT TOP (400) GameThrowId, GameRunId, PlayerName, EndedAt, ThrowNo, AngleDeg, Speed, Wind,
                  WindBucket, WindBucketOrder, IsChocolate, IsCaught, ChildNo, ChildName, EndX, EndY, FlightMs
             FROM game.vw_ThrowAnalysis
             ${onlyMine}
            ORDER BY EndedAt DESC, ThrowNo DESC`
        ),
        pool.request().input('Scope', sql.NVarChar(256), scopeValue).query(
          `SELECT Scope, ChildNo, ChildName, Throws, Catches, CatchRatePct
             FROM game.vw_CatchRateByChild
            WHERE Scope = @Scope
            ORDER BY ChildNo`
        ),
        pool.request().input('Scope', sql.NVarChar(256), scopeValue).query(
          `SELECT Scope, WindBucketOrder, WindBucket, Throws, Catches, CatchRatePct
             FROM game.vw_CatchRateByWind
            WHERE Scope = @Scope
            ORDER BY WindBucketOrder`
        ),
        pool.request().input('Email', sql.NVarChar(256), email).query(
          `SELECT TOP (20) GameRunId, PlayerName, Score, Catches, ChocolateCatches, Throws, BestStreak, EndedAt
             FROM game.vw_PlayerRun
             ${onlyMine}
            ORDER BY EndedAt DESC`
        ),
      ]);
      return {
        loaded: true,
        throws: throwRows.recordset.map((r) => ({
          gameThrowId: Number(r.GameThrowId),
          gameRunId: Number(r.GameRunId),
          playerName: String(r.PlayerName),
          endedAt: iso(r.EndedAt),
          throwNo: Number(r.ThrowNo),
          angleDeg: Number(r.AngleDeg),
          speed: Number(r.Speed),
          wind: Number(r.Wind),
          windBucket: String(r.WindBucket),
          windBucketOrder: Number(r.WindBucketOrder),
          isChocolate: Boolean(r.IsChocolate),
          isCaught: Boolean(r.IsCaught),
          childNo: num(r.ChildNo),
          childName: r.ChildName === null ? null : String(r.ChildName),
          endX: Number(r.EndX),
          endY: Number(r.EndY),
          flightMs: Number(r.FlightMs ?? 0),
        })),
        byChild: byChild.recordset.map((r) => ({
          scope: String(r.Scope),
          childNo: Number(r.ChildNo),
          childName: String(r.ChildName),
          throws: Number(r.Throws),
          catches: Number(r.Catches),
          catchRatePct: num(r.CatchRatePct),
        })),
        byWind: byWind.recordset.map((r) => ({
          scope: String(r.Scope),
          windBucketOrder: Number(r.WindBucketOrder),
          windBucket: String(r.WindBucket),
          throws: Number(r.Throws),
          catches: Number(r.Catches),
          catchRatePct: num(r.CatchRatePct),
        })),
        runs: runs.recordset.map((r) => ({
          gameRunId: Number(r.GameRunId),
          playerName: String(r.PlayerName),
          score: Number(r.Score),
          catches: Number(r.Catches),
          chocolateCatches: Number(r.ChocolateCatches),
          throws: Number(r.Throws),
          bestStreak: Number(r.BestStreak),
          endedAt: iso(r.EndedAt),
        })),
      };
    } catch (error) {
      console.error('loadAnalysis SQL operation failed:', error);
      return { loaded: false, code: sqlFailureCode(error) };
    } finally {
      await closePool(pool);
    }
  },
  []
);
