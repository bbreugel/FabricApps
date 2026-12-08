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
  getCommuteAdvice: {
    input: { request: { workPreference: 'home' | 'office' | 'either'; officeReason: 'meeting' | 'team-day' | 'workshop' | 'social' | 'no-particular-reason'; officeImportance: number; commuteBand: 'under-10' | '10-25' | '25-50' | 'over-50' } };
    output: { ok: true; traffic: { measuredSites: number; speedReadings: number; lowSpeedSites: number; lowSpeedPercent: number; averageSpeedKph: number; measurementAgeMinutes: number; latestMeasurementAt: string }; weather: null | { bulletin: string; conditions: string[]; temperaturesC: number[]; filename: string }; weatherNotice: null | string; decision: { score: number; recommendation: 'WORK_FROM_HOME' | 'CONSIDER_HOME' | 'GO_TO_OFFICE'; breakdown: { label: string; points: number; detail: string }[] } } | { ok: false; code: 'INVALID_INPUT' | 'AUTHENTICATION_FAILED' | 'PROVIDER_REJECTED' | 'PROVIDER_TIMEOUT' | 'PROVIDER_UNAVAILABLE' | 'NO_TRAFFIC_DATA' | 'NO_WEATHER_DATA'; message: string };
  };
};
