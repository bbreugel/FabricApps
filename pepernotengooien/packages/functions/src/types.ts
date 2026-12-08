/**
 * Function schema types for RayfinClient.
 *
 * AUTO-GENERATED — do not edit manually.
 * Re-generated automatically when function source files change.
 *
 * If this file is not updating automatically, run:
 *   rayfin dev functions apply
 *
 * The schema is a closed object type: only the function names listed
 * below are accepted by RayfinClient.functions.<name>.invoke(...).
 * Adding, renaming, or changing the signature of a udf.func() call
 * regenerates this file and surfaces type errors at every consumer.
 *
 * IMPORTANT: This file must NOT import any Node.js packages — it is
 * resolved by the frontend app's TypeScript compiler.
 */

export type AppFunctionsSchema = {
  saveGameRun: {
    input: { playerName: string; score: number; throws: number; catches: number; chocolateCatches: number; bestStreak: number; startedAt: string; throwsJson: string };
    output: { saved: true } | { saved: false; code: string };
  };
  loadScoreboard: {
    input: { highScoreLimit: number };
    output: { loaded: true; totals: null | { runsLogged: number; players: number; pepernotenThrown: number; pepernotenCaught: number; chocolateCaught: number; catchRatePct: null | number; lastRunAt: null | string }; highScores: { highScoreRank: number; playerName: string; score: number; catches: number; throws: number }[]; mine: { gameRunId: number; playerName: string; score: number; catches: number; chocolateCatches: number; throws: number; bestStreak: number; endedAt: string; isPersonalBest: number }[]; recent: { gameRunId: number; playerName: string; score: number; catches: number; throws: number; endedAt: string }[] } | { loaded: false; code: string };
  };
  loadAnalysis: {
    input: { scope: string };
    output: { loaded: true; throws: { gameThrowId: number; gameRunId: number; playerName: string; endedAt: string; throwNo: number; angleDeg: number; speed: number; wind: number; windBucket: string; windBucketOrder: number; isChocolate: boolean; isCaught: boolean; childNo: null | number; childName: null | string; endX: number; endY: number; flightMs: number }[]; byChild: { scope: string; childNo: number; childName: string; throws: number; catches: number; catchRatePct: null | number }[]; byWind: { scope: string; windBucketOrder: number; windBucket: string; throws: number; catches: number; catchRatePct: null | number }[]; runs: { gameRunId: number; playerName: string; score: number; catches: number; chocolateCatches: number; throws: number; bestStreak: number; endedAt: string }[] } | { loaded: false; code: string };
  };
};
