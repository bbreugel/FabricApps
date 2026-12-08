import type { GraphQLBackedConnector } from '@microsoft/rayfin-connector-fabric-graphql';
import type { ConnectorConfig } from '@microsoft/rayfin-connectors';

import type { FixStep } from './FixStep.js';
import type { ItemVerdict } from './ItemVerdict.js';
import type { Promise } from './Promise.js';

export type { FixStep } from './FixStep.js';
export type { ItemVerdict } from './ItemVerdict.js';
export type { Promise } from './Promise.js';

export const connectorConfig = {
  connector: 'fabric-sqldatabase',
  operations: ['read'],
  entities: {
    FixStep: ['fixStepId', 'signalCode', 'stepOrder', 'stepText'],
    ItemVerdict: [
      'auditedItemId',
      'itemName',
      'itemType',
      'workspaceName',
      'ownerName',
      'ownerEmail',
      'score',
      'verdict',
      'riskByChristmas',
      'signalCode',
      'penalty',
      'evidenceText',
      'verdictText',
    ],
    Promise: [
      'promiseId',
      'auditedItemId',
      'promisedBy',
      'promisedByEmail',
      'promisedFor',
      'note',
      'createdAt',
      'status',
      'checkedAt',
    ],
  },
} as const satisfies ConnectorConfig;

export type SantaAuditSchema = GraphQLBackedConnector<
  {
    FixStep: typeof FixStep;
    ItemVerdict: typeof ItemVerdict;
    Promise: typeof Promise;
  },
  typeof connectorConfig
>;
