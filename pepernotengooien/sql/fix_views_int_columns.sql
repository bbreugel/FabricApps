/* =====================================================================
   Pepernoten Party - scoreboard and Piet's analyses stay empty
   Cause : the views return BIGINT columns (GameRunId, GameThrowId and the
           RANK() in the high scores), while the connector entities declare
           them as @int (32-bit). The GraphQL connector can't return them,
           the query fails, and Promise.all in the app empties every card.
   Fix   : let the views return INT, matching the entities. Same column
           names, so no app change or redeploy is needed.
   Run once in the game database (WS_Benito_App).
   ===================================================================== */

CREATE OR ALTER VIEW game.vw_HighScore
AS
SELECT ranked.HighScoreRank
     , ranked.PlayerName
     , ranked.Score
     , ranked.Catches
     , ranked.Throws
     , ranked.BestStreak
     , ranked.EndedAt
  FROM (
        SELECT best.PlayerName
             , best.Score
             , best.Catches
             , best.Throws
             , best.BestStreak
             , best.EndedAt
             , CAST(RANK() OVER (ORDER BY best.Score DESC, best.EndedAt) AS INT) AS HighScoreRank
          FROM (
                SELECT r.PlayerName
                     , r.Score
                     , r.Catches
                     , r.Throws
                     , r.BestStreak
                     , r.EndedAt
                     , ROW_NUMBER() OVER (PARTITION BY COALESCE(r.PlayerEmail, r.PlayerName)
                                          ORDER BY r.Score DESC, r.EndedAt) AS PlayerRunNo
                  FROM game.GameRun AS r
               ) AS best
         WHERE best.PlayerRunNo = 1
       ) AS ranked
 WHERE ranked.HighScoreRank <= 10;
GO

CREATE OR ALTER VIEW game.vw_RecentRun
AS
SELECT TOP (20)
       CAST(r.GameRunId AS INT) AS GameRunId
     , r.PlayerName
     , r.Score
     , r.Catches
     , r.Throws
     , r.EndedAt
  FROM game.GameRun AS r
 ORDER BY r.EndedAt DESC;
GO

CREATE OR ALTER VIEW game.vw_PlayerRun
AS
SELECT CAST(r.GameRunId AS INT) AS GameRunId
     , r.PlayerEmail
     , r.PlayerName
     , r.Score
     , r.Catches
     , r.ChocolateCatches
     , r.Throws
     , r.BestStreak
     , r.EndedAt
     , CASE WHEN r.Score = MAX(r.Score) OVER (PARTITION BY r.PlayerEmail) THEN 1 ELSE 0 END AS IsPersonalBest
  FROM game.GameRun AS r
 WHERE r.PlayerEmail IS NOT NULL;
GO

CREATE OR ALTER VIEW game.vw_ThrowAnalysis
AS
SELECT CAST(t.GameThrowId AS INT) AS GameThrowId
     , CAST(t.GameRunId AS INT)   AS GameRunId
     , r.PlayerEmail
     , r.PlayerName
     , r.EndedAt
     , t.ThrowNo
     , t.AngleDeg
     , t.Speed
     , t.Wind
     , CASE WHEN t.Wind <= -120 THEN 'Strong headwind'
            WHEN t.Wind < 0     THEN 'Light headwind'
            WHEN t.Wind = 0     THEN 'Calm'
            WHEN t.Wind < 120   THEN 'Light tailwind'
            ELSE 'Strong tailwind' END                                     AS WindBucket
     , CASE WHEN t.Wind <= -120 THEN 1 WHEN t.Wind < 0 THEN 2 WHEN t.Wind = 0 THEN 3
            WHEN t.Wind < 120 THEN 4 ELSE 5 END                            AS WindBucketOrder
     , t.IsChocolate
     , t.IsCaught
     , t.ChildNo
     , CHOOSE(t.ChildNo, 'Lotte', 'Daan', 'Fenna', 'Milan')                AS ChildName
     , t.EndX
     , t.EndY
     , ISNULL(t.FlightMs, 0)                                               AS FlightMs   -- entity declares it non-null
  FROM game.GameThrow AS t
  JOIN game.GameRun AS r
    ON r.GameRunId = t.GameRunId;
GO

/* ---------- Check: every column the app reads is now INT -------------- */
SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE
  FROM INFORMATION_SCHEMA.COLUMNS
 WHERE TABLE_SCHEMA = 'game'
   AND TABLE_NAME LIKE 'vw[_]%'
   AND DATA_TYPE = 'bigint';          -- expect no rows
GO
