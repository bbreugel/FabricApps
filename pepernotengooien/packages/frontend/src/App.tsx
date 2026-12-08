import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent,
} from 'react';

import { GameCanvas, type GameRunPayload } from './GameCanvas';
import { KIDS } from './game-constants';
import './pepernoten.css';

import { useAuth } from '@/hooks/auth.context';
import { getRayfinClient } from '@/lib/rayfin-client';

type AnalysisScope = 'mine' | 'all';
type Tab = 'play' | 'analysis';

function failureCode(error: unknown) {
  if (typeof error !== 'object' || error === null) return '';
  const value = error as {
    code?: unknown;
    status?: unknown;
    statusCode?: unknown;
  };
  const status =
    typeof value.status === 'number'
      ? value.status
      : typeof value.statusCode === 'number'
        ? value.statusCode
        : undefined;
  if (status !== undefined) return `HTTP ${status}`;
  return typeof value.code === 'string' &&
    /^[A-Za-z0-9_-]{1,48}$/.test(value.code)
    ? value.code
    : '';
}

function dataFailureMessage(error: unknown) {
  const code = failureCode(error);
  if (code === 'HTTP 401') {
    return 'The database request was not authenticated. Refresh your Fabric sign-in and reload the app.';
  }
  if (code === 'HTTP 403') {
    return 'The app identity may not have read access to the game views, or connector access may be disabled.';
  }
  return `The database request failed${code ? ` (${code})` : ''}. Check the browser console for details and confirm the app identity can read the game views.`;
}

function saveFailureMessage(error: unknown) {
  const message = error instanceof Error ? error.message : '';
  const serverCode = message.match(
    /SAVE_RUN_FAILED:(SQL_[A-Za-z0-9_-]{1,48})/
  )?.[1];
  const safeCodes = [
    'SQL_TOKEN_UNAVAILABLE',
    'SQL_EXECUTE_DENIED',
    'SQL_DATABASE_ACCESS_DENIED',
    'SQL_PROCEDURE_NOT_FOUND',
    'SQL_AUTHENTICATION_FAILED',
  ];
  const code = safeCodes.find((value) => message.includes(value));
  if (code === 'SQL_TOKEN_UNAVAILABLE') {
    return 'The app did not receive a SQL access token. Check its deployed Functions identity and republish the app.';
  }
  if (code === 'SQL_EXECUTE_DENIED') {
    return 'SQL denied a permission required to save. Check the app identity’s EXECUTE access on game.usp_SaveRun and permissions on objects the procedure uses.';
  }
  if (code === 'SQL_DATABASE_ACCESS_DENIED') {
    return 'The app identity could not access WS_Benito_App. Check that it has access to this database.';
  }
  if (code === 'SQL_PROCEDURE_NOT_FOUND') {
    return 'The database could not find game.usp_SaveRun. Confirm the procedure exists in WS_Benito_App.';
  }
  if (code === 'SQL_AUTHENTICATION_FAILED') {
    return 'The app identity could not authenticate to SQL. Check its database access and refresh the deployed app identity.';
  }
  if (message.includes('SAVE_RUN_FAILED:RUN_REJECTED')) {
    return 'The server rejected this run because its throw log did not pass the checks. Play another run; if this keeps happening, check the function log line "saveGameRun rejected the run".';
  }
  if (serverCode === 'SQL_ERROR_ELOGIN') {
    return 'SQL rejected the app identity while opening the database connection, before the save procedure ran. Confirm the exact deployed Functions identity is recognized in WS_Benito_App; an EXECUTE grant alone cannot fix a login failure.';
  }
  if (serverCode) {
    return `SQL could not save the run (${serverCode}). Share this code with your Fabric administrator and check the function logs for the matching SQL error.`;
  }
  return `The save request failed${failureCode(error) ? ` (${failureCode(error)})` : ''}. Check the browser console and the app's function logs for details.`;
}

// The scoreboard and Piet's analyses are read through backend functions that query
// the game views directly. The gamedb connector's GraphQL schema is not applied
// to the app backend, so connector reads fail with "No schema document exists".
class LoadFailedError extends Error {
  constructor(readonly code: string) {
    super(`LOAD_FAILED:${code}`);
    this.name = 'LoadFailedError';
  }
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the backend filters on the signed-in email
async function loadBoard(_email: string) {
  const client = await getRayfinClient();
  const result = await client.functions.loadScoreboard.invoke({ highScoreLimit: 10 });
  if (!result.loaded) throw new LoadFailedError(result.code);
  return {
    totals: result.totals,
    highScores: result.highScores,
    mine: result.mine,
    recent: result.recent,
  };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- the backend filters on the signed-in email
async function loadAnalysis(_email: string, scope: AnalysisScope) {
  const client = await getRayfinClient();
  const result = await client.functions.loadAnalysis.invoke({ scope });
  if (!result.loaded) throw new LoadFailedError(result.code);
  return {
    throws: result.throws,
    byChild: result.byChild,
    byWind: result.byWind,
    runs: [...result.runs].reverse(),
  };
}

type BoardData = Awaited<ReturnType<typeof loadBoard>>;
type AnalysisData = Awaited<ReturnType<typeof loadAnalysis>>;
type RateRow = {
  throws: number;
  catches: number;
  catchRatePct?: number | null;
};

const CHILD_COLORS = ['#2E7D5B', '#1E5FA8', '#E8B64C', '#7A3E9D'];
const WIND_COLOR = '#1E5FA8';

function firstNameFromEmail(email: string | undefined) {
  const localPart = email?.split('@', 1)[0] ?? '';
  const firstWord = localPart.split(/[._+-]/, 1)[0] ?? '';
  if (!firstWord) return 'Player';
  return firstWord.charAt(0).toLocaleUpperCase() + firstWord.slice(1);
}

function getMillis(value: Date | string) {
  return value instanceof Date ? value.getTime() : Date.parse(value);
}

function ago(value: Date | string) {
  const minutes = Math.max(0, Math.round((Date.now() - getMillis(value)) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return `${Math.round(minutes / 60)} h ago`;
}

function percent(caught: number, throws: number) {
  return throws ? Math.round((100 * caught) / throws) : 0;
}

function rate(row: RateRow) {
  return row.catchRatePct == null
    ? percent(row.catches, row.throws)
    : Math.round(row.catchRatePct);
}

function App() {
  const { session } = useAuth();
  const email = session?.user?.email ?? '';
  const [playerName, setPlayerName] = useState(() => {
    try {
      return localStorage.getItem('pepernoten.player')?.slice(0, 24) ?? '';
    } catch {
      return '';
    }
  });
  const [tab, setTab] = useState<Tab>(() =>
    window.location.hash === '#analyses' ? 'analysis' : 'play'
  );
  const [scope, setScope] = useState<AnalysisScope>('mine');
  const [board, setBoard] = useState<{
    data: BoardData | null;
    loading: boolean;
    error: string | null;
  }>({ data: null, loading: true, error: null });
  const [analysis, setAnalysis] = useState<{
    data: AnalysisData | null;
    loading: boolean;
    error: string | null;
  }>({ data: null, loading: false, error: null });
  const defaultName = useMemo(() => firstNameFromEmail(email), [email]);
  const shownName = playerName.trim() || defaultName;

  const refreshBoard = useCallback(async () => {
    setBoard((current) => ({ ...current, loading: true, error: null }));
    try {
      const data = await loadBoard(email);
      setBoard({ data, loading: false, error: null });
    } catch (error) {
      console.error('Scoreboard query failed:', error);
      setBoard((current) => ({
        ...current,
        loading: false,
        error: dataFailureMessage(error),
      }));
    }
  }, [email]);

  const refreshAnalysis = useCallback(
    async (requestedScope: AnalysisScope = scope) => {
      setAnalysis((current) => ({
        ...current,
        loading: true,
        error: null,
      }));
      try {
        const data = await loadAnalysis(email, requestedScope);
        setAnalysis({ data, loading: false, error: null });
      } catch (error) {
        console.error('Analysis query failed:', error);
        setAnalysis((current) => ({
          ...current,
          loading: false,
          error: dataFailureMessage(error),
        }));
      }
    },
    [email, scope]
  );

  useEffect(() => {
    let active = true;
    loadBoard(email)
      .then((data) => {
        if (active) setBoard({ data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        console.error('Scoreboard query failed:', error);
        if (active)
          setBoard((current) => ({
            ...current,
            loading: false,
            error: dataFailureMessage(error),
          }));
      });
    return () => {
      active = false;
    };
  }, [email]);

  useEffect(() => {
    if (tab !== 'analysis') return;
    let active = true;
    loadAnalysis(email, scope)
      .then((data) => {
        if (active) setAnalysis({ data, loading: false, error: null });
      })
      .catch((error: unknown) => {
        console.error('Analysis query failed:', error);
        if (active)
          setAnalysis((current) => ({
            ...current,
            loading: false,
            error: dataFailureMessage(error),
          }));
      });
    return () => {
      active = false;
    };
  }, [email, scope, tab]);

  useEffect(() => {
    const onHashChange = () =>
      setTab(window.location.hash === '#analyses' ? 'analysis' : 'play');
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const updatePlayerName = (value: string) => {
    setPlayerName(value);
    try {
      localStorage.setItem('pepernoten.player', value);
    } catch {
      // The editable name still works for the current page session.
    }
  };

  const saveRun = useCallback(
    async (run: GameRunPayload) => {
      try {
        const client = await getRayfinClient();
        const result = await client.functions.saveGameRun.invoke({
          playerName: run.playerName,
          score: run.score,
          throws: run.throws,
          catches: run.catches,
          chocolateCatches: run.chocolateCatches,
          bestStreak: run.bestStreak,
          startedAt: run.startedAt,
          throwsJson: run.throwsJson,
        });
        if (!result.saved) {
          throw new Error(`SAVE_RUN_FAILED:${result.code}`);
        }
      } catch (error) {
        console.error('Saving the run failed:', error);
        throw new Error(saveFailureMessage(error));
      }
      await Promise.all([refreshBoard(), refreshAnalysis(scope)]);
    },
    [refreshAnalysis, refreshBoard, scope]
  );

  const showTab = (next: Tab) => {
    setTab(next);
    const hash = next === 'analysis' ? '#analyses' : '#play';
    if (window.location.hash !== hash) {
      window.history.replaceState(null, '', hash);
    }
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const next = tab === 'play' ? 'analysis' : 'play';
    showTab(next);
    document.getElementById(next === 'play' ? 'tabPlay' : 'tabAna')?.focus();
  };

  return (
    <div className="party-app">
      <header className="top">
        <div className="top-inner">
          <h1>Pepernoten Party</h1>
          <p>
            Help Piet throw pepernoten into the hands of the children. They
            won&apos;t stand still.
          </p>
          <span className="tag">12 Days of Fabric Apps · Day 7: Reindeer Games</span>
        </div>
        <nav className="tabs" role="tablist" aria-label="Views" onKeyDown={onTabKeyDown}>
          <button
            id="tabPlay"
            type="button"
            role="tab"
            aria-selected={tab === 'play'}
            aria-controls="viewPlay"
            tabIndex={tab === 'play' ? 0 : -1}
            onClick={() => showTab('play')}
          >
            Play
          </button>
          <button
            id="tabAna"
            type="button"
            role="tab"
            aria-selected={tab === 'analysis'}
            aria-controls="viewAna"
            tabIndex={tab === 'analysis' ? 0 : -1}
            onClick={() => showTab('analysis')}
          >
            Piet&apos;s analyses
          </button>
        </nav>
      </header>

      <main
        className="main"
        id="viewPlay"
        role="tabpanel"
        aria-labelledby="tabPlay"
        hidden={tab !== 'play'}
      >
        <GameCanvas
          playerName={shownName}
          onPlayerNameChange={updatePlayerName}
          onSaveRun={saveRun}
        />
        <aside className="side" aria-label="Scoreboard">
          <div className="card">
            <h3>Total runs logged</h3>
            {board.error ? (
              <p className="empty" role="alert">{board.error}</p>
            ) : board.loading && !board.data ? (
              <div className="loading">Loading scoreboard…</div>
            ) : (
              <Totals totals={board.data?.totals ?? null} />
            )}
          </div>
          <div className="card">
            <h3>
              High scores <small>best run per player</small>
            </h3>
            {board.error ? (
              <p className="empty">{board.error}</p>
            ) : (
              <HighScores
                rows={board.data?.highScores ?? []}
                loading={board.loading && !board.data}
                playerName={shownName}
              />
            )}
          </div>
          <div className="card">
            <h3>
              Your tries <small>{shownName}</small>
            </h3>
            {board.error ? (
              <p className="empty">{board.error}</p>
            ) : (
              <MyRuns
                rows={board.data?.mine ?? []}
                loading={board.loading && !board.data}
              />
            )}
          </div>
          <div className="card">
            <h3>Recent runs</h3>
            {board.error ? (
              <p className="empty">{board.error}</p>
            ) : (
              <RecentRuns
                rows={board.data?.recent ?? []}
                loading={board.loading && !board.data}
                playerName={shownName}
              />
            )}
          </div>
        </aside>
      </main>

      <section
        className="ana"
        id="viewAna"
        role="tabpanel"
        aria-labelledby="tabAna"
        hidden={tab !== 'analysis'}
      >
        <div className="ahead">
          <h2>Piet&apos;s analyses</h2>
          <div className="seg" role="group" aria-label="Whose throws">
            <button
              type="button"
              aria-pressed={scope === 'mine'}
              onClick={() => setScope('mine')}
            >
              Your throws
            </button>
            <button
              type="button"
              aria-pressed={scope === 'all'}
              onClick={() => setScope('all')}
            >
              Everyone
            </button>
          </div>
        </div>
        {analysis.error ? (
          <div className="analysis-error" role="alert">
            <span>Piet&apos;s analyses could not be loaded. {analysis.error}</span>
            <button
              type="button"
              className="retry"
              onClick={() => void refreshAnalysis(scope)}
            >
              Retry
            </button>
          </div>
        ) : analysis.loading && !analysis.data ? (
          <div className="loading">Loading throw analyses…</div>
        ) : analysis.data ? (
          <AnalysisView
            data={analysis.data}
            isMine={scope === 'mine'}
            playerName={shownName}
          />
        ) : null}
      </section>

      <footer className="footer">
        Pepernoten Party by Your Analytical Bridge
      </footer>
    </div>
  );
}

function Totals({ totals }: { totals: BoardData['totals'] | null }) {
  if (!totals) return <p className="empty">No runs logged yet. Be the first!</p>;
  const values: [number | string, string][] = [
    [totals.runsLogged, 'runs logged'],
    [totals.players, 'players'],
    [totals.pepernotenThrown, 'pepernoten thrown'],
    [`${percent(totals.pepernotenCaught, totals.pepernotenThrown)}%`, 'caught'],
  ];
  return (
    <div className="tot">
      {values.map(([value, label]) => (
        <div key={label}>
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}

function HighScores({
  rows,
  loading,
  playerName,
}: {
  rows: BoardData['highScores'];
  loading: boolean;
  playerName: string;
}) {
  if (loading) return <div className="loading">Loading high scores…</div>;
  if (!rows.length) return <p className="empty">No high scores yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Player</th>
          <th className="n">Score</th>
          <th className="n">Caught</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={`${row.highScoreRank}-${row.playerName}`}
            className={row.playerName.toLowerCase() === playerName.toLowerCase() ? 'me' : ''}
          >
            <td>{row.highScoreRank}</td>
            <td>{row.playerName}</td>
            <td className="n">{row.score}</td>
            <td className="n">
              {row.catches}/{row.throws}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function MyRuns({
  rows,
  loading,
}: {
  rows: BoardData['mine'];
  loading: boolean;
}) {
  if (loading) return <div className="loading">Loading your runs…</div>;
  if (!rows.length) {
    return <p className="empty">No runs yet. Your first one counts!</p>;
  }
  const best = Math.max(...rows.map((row) => row.score));
  return (
    <table>
      <thead>
        <tr>
          <th>When</th>
          <th className="n">Score</th>
          <th className="n">Caught</th>
          <th className="n">Choc.</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.gameRunId}
            className={row.score === best ? 'me' : ''}
          >
            <td>
              {ago(row.endedAt)}
              {row.score === best ? ' ★' : ''}
            </td>
            <td className="n">{row.score}</td>
            <td className="n">
              {row.catches}/{row.throws}
            </td>
            <td className="n">{row.chocolateCatches}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function RecentRuns({
  rows,
  loading,
  playerName,
}: {
  rows: BoardData['recent'];
  loading: boolean;
  playerName: string;
}) {
  if (loading) return <div className="loading">Loading recent runs…</div>;
  if (!rows.length) return <p className="empty">No runs yet.</p>;
  return (
    <table>
      <thead>
        <tr>
          <th>Player</th>
          <th className="n">Score</th>
          <th className="n">When</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr
            key={row.gameRunId}
            className={row.playerName.toLowerCase() === playerName.toLowerCase() ? 'me' : ''}
          >
            <td>{row.playerName}</td>
            <td className="n">{row.score}</td>
            <td className="n">{ago(row.endedAt)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function AnalysisView({
  data,
  isMine,
  playerName,
}: {
  data: AnalysisData;
  isMine: boolean;
  playerName: string;
}) {
  const throws = [...data.throws].reverse();
  const caught = throws.filter((item) => item.isCaught);
  const chocolate = throws.filter((item) => item.isChocolate);
  const chocolateCaught = chocolate.filter((item) => item.isCaught);
  const avgScore = data.runs.length
    ? Math.round(
        data.runs.reduce((total, run) => total + run.score, 0) /
          data.runs.length
      )
    : 0;
  const bestStreak = data.runs.length
    ? Math.max(...data.runs.map((run) => run.bestStreak))
    : 0;
  const kidRows = data.byChild.map((row, i) => ({
    label: row.childName,
    throws: row.throws,
    rate: rate(row),
    color: CHILD_COLORS[i % CHILD_COLORS.length],
  }));
  const windRows = data.byWind.map((row) => ({
    label: row.windBucket,
    throws: row.throws,
    rate: rate(row),
    color: WIND_COLOR,
  }));
  const windBest = [...windRows]
    .filter((row) => row.throws >= 3)
    .sort((a, b) => b.rate - a.rate)[0];
  const windWorst = [...windRows]
    .filter((row) => row.throws >= 3)
    .sort((a, b) => a.rate - b.rate)[0];
  const childBest = [...kidRows]
    .filter((row) => row.throws >= 3)
    .sort((a, b) => b.rate - a.rate)[0];
  const childWorst = [...kidRows]
    .filter((row) => row.throws >= 3)
    .sort((a, b) => a.rate - b.rate)[0];
  const findings = [
    windBest && windWorst && windBest.label !== windWorst.label
      ? `Best wind: ${windBest.label} (${windBest.rate}%); toughest: ${windWorst.label} (${windWorst.rate}%).`
      : null,
    childBest && childWorst && childBest.label !== childWorst.label
      ? `Easiest to catch: ${childBest.label} (${childBest.rate}%); hardest: ${childWorst.label} (${childWorst.rate}%).`
      : null,
  ].filter((item): item is string => Boolean(item));
  const scoreRuns = data.runs.slice(-20);
  const scorePoints = scoreRuns.map((run, index) => {
    const x = scoreRuns.length < 2 ? 250 : 30 + (index * 440) / (scoreRuns.length - 1);
    const max = Math.max(50, ...scoreRuns.map((row) => row.score));
    const y = 190 - (run.score / max) * 150;
    return { x, y, score: run.score, id: run.gameRunId };
  });

  return (
    <>
      <div className="find">
        <b>Piet&apos;s finding:</b>{' '}
        {findings.length
          ? findings.join(' ')
          : `Play at least three throws in more wind and catch attempts to reveal patterns${isMine ? ` for ${playerName}` : ''}.`}
      </div>
      <div className="kpis">
        {[
          [throws.length, 'throws analysed'],
          [`${percent(caught.length, throws.length)}%`, 'catch rate'],
          [`${chocolateCaught.length}/${chocolate.length}`, 'chocolate caught'],
          [bestStreak, 'best streak'],
          [avgScore, 'average score'],
        ].map(([value, label]) => (
          <div className="kpi" key={label}>
            <b>{value}</b>
            <span>{label}</span>
          </div>
        ))}
      </div>
      <div className="grid2">
        <div className="card">
          <h3>
            Where the pepernoten land <small>latest {throws.length} throws</small>
          </h3>
          <div className="map">
            <svg
              viewBox="0 250 960 300"
              preserveAspectRatio="none"
              role="img"
              aria-label="Landing spots of throws along the street"
            >
              <rect x="0" y="250" width="960" height="250" fill="#1b2a4d" />
              <rect x="0" y={GROUND} width="960" height="50" fill="#3a3a48" />
              {KIDS.map((kid, index) => (
                <rect
                  key={kid.name}
                  x={300 + index * 150}
                  y={GROUND - 4}
                  width="150"
                  height="4"
                  fill={CHILD_COLORS[index]}
                  opacity=".8"
                />
              ))}
              <circle cx={ORIGIN_X} cy={ORIGIN_Y} r="9" fill="#7A3E9D" />
              <text
                x={ORIGIN_X}
                y={ORIGIN_Y - 16}
                fill="#fff"
                fontSize="18"
                textAnchor="middle"
                fontFamily="Montserrat"
                fontWeight="800"
              >
                Piet
              </text>
              {throws.map((item) => (
                <circle
                  key={item.gameThrowId}
                  cx={Math.max(0, Math.min(950, item.endX))}
                  cy={Math.max(250, Math.min(530, item.endY))}
                  r={item.isChocolate ? 7 : 5}
                  fill={
                    item.isCaught
                      ? item.isChocolate
                        ? '#5c2e14'
                        : '#E8B64C'
                      : '#ff6b81'
                  }
                  stroke={item.isChocolate ? '#c98e62' : undefined}
                  strokeWidth={item.isChocolate ? 2 : undefined}
                  opacity=".85"
                />
              ))}
            </svg>
          </div>
          <div className="legend">
            <span>
              <i className="dot caught-dot" /> caught
            </span>
            <span>
              <i className="dot choc-dot" /> chocolate, caught
            </span>
            <span>
              <i className="dot miss-dot" /> missed
            </span>
          </div>
        </div>
        <div className="card">
          <h3>
            Catch rate per child <small>nearest child</small>
          </h3>
          <RateBars rows={kidRows} />
        </div>
        <div className="card">
          <h3>
            Wind makes it harder <small>catch rate by wind</small>
          </h3>
          <RateBars rows={windRows} />
        </div>
        <div className="card">
          <h3>
            Score per run <small>{scoreRuns.length ? `last ${scoreRuns.length} runs` : ''}</small>
          </h3>
          <div className="prog">
            {scoreRuns.length < 2 ? (
              <p className="empty">Two runs needed for a trend.</p>
            ) : (
              <svg
                viewBox="0 0 500 220"
                preserveAspectRatio="none"
                role="img"
                aria-label="Score per run, oldest to newest"
              >
                <line
                  x1="30"
                  x2="480"
                  y1="194"
                  y2="194"
                  stroke="var(--line)"
                />
                <polyline
                  fill="none"
                  stroke="#C8102E"
                  strokeWidth="3"
                  points={scorePoints.map((point) => `${point.x},${point.y}`).join(' ')}
                />
                {scorePoints.map((point) => (
                  <circle
                    key={point.id}
                    cx={point.x}
                    cy={point.y}
                    r="4.5"
                    fill="#C8102E"
                  />
                ))}
                <text x="30" y="214" fontSize="12" fill="var(--quiet)">
                  oldest
                </text>
                <text
                  x="480"
                  y="214"
                  fontSize="12"
                  textAnchor="end"
                  fill="var(--quiet)"
                >
                  newest
                </text>
              </svg>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

const ORIGIN_X = 137;
const ORIGIN_Y = 365;
const GROUND = 500;

function RateBars({
  rows,
}: {
  rows: { label: string; throws: number; rate: number; color: string }[];
}) {
  if (!rows.length) return <p className="empty">No throws in this view yet.</p>;
  return (
    <div className="rows">
      {rows.map((row) => (
        <div className="row" key={row.label}>
          <span>
            {row.label}
            <small>{row.throws} throws</small>
          </span>
          <div
            className="track"
            role="meter"
            aria-label={`${row.label} catch rate`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={row.rate}
          >
            <div
              className="fill"
              style={{
                width: `${Math.max(0, Math.min(100, row.rate))}%`,
                background: row.color,
              }}
            />
          </div>
          <span className="n">{row.throws ? `${row.rate}%` : '–'}</span>
        </div>
      ))}
    </div>
  );
}

export default App;
