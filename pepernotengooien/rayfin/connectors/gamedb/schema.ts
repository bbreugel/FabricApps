import type { GraphQLBackedConnector } from '@microsoft/rayfin-connector-fabric-graphql';
import type { ConnectorConfig } from '@microsoft/rayfin-connectors';

import { CatchRateByChild } from './CatchRateByChild.js';
import { CatchRateByWind } from './CatchRateByWind.js';
import { HighScore } from './HighScore.js';
import { PlayerRun } from './PlayerRun.js';
import { RecentRun } from './RecentRun.js';
import { RunTotals } from './RunTotals.js';
import { ThrowAnalysis } from './ThrowAnalysis.js';

export type {
  CatchRateByChild,
  CatchRateByWind,
  HighScore,
  PlayerRun,
  RecentRun,
  RunTotals,
  ThrowAnalysis,
};

export const connectorConfig = {
  connector: 'fabric-sqldatabase',
  operations: ['read'],
  entities: {
    CatchRateByChild,
    CatchRateByWind,
    HighScore,
    PlayerRun,
    RecentRun,
    RunTotals,
    ThrowAnalysis,
  },
} as const satisfies ConnectorConfig;

export type GameDbSchema = GraphQLBackedConnector<
  {
    CatchRateByChild: typeof CatchRateByChild;
    CatchRateByWind: typeof CatchRateByWind;
    HighScore: typeof HighScore;
    PlayerRun: typeof PlayerRun;
    RecentRun: typeof RecentRun;
    RunTotals: typeof RunTotals;
    ThrowAnalysis: typeof ThrowAnalysis;
  },
  typeof connectorConfig
>;
