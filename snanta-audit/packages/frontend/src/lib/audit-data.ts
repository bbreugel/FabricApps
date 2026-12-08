import type {
  FixStep,
  ItemVerdict,
} from '../../../../rayfin/connectors/santaaudit/schema.js';

import { getRayfinClient } from './rayfin-client';

export interface AuditSignal {
  code: string;
  penalty: number | null;
  evidence: string | null;
  verdict: string | null;
}

export interface AuditItem {
  id: number;
  name: string;
  type: string;
  workspace: string;
  owner: string | null;
  score: number;
  verdict: string;
  riskByChristmas: number | null;
  signals: AuditSignal[];
}

export interface AuditSnapshot {
  items: AuditItem[];
  fixSteps: Pick<FixStep, 'signalCode' | 'stepOrder' | 'stepText'>[];
  promises: {
    auditedItemId: number;
    promisedFor: Date | string;
    note?: string | null;
    status: string;
    createdAt: Date | string;
    checkedAt?: Date | string | null;
  }[];
}

type VerdictRow = Pick<
  ItemVerdict,
  | 'auditedItemId'
  | 'itemName'
  | 'itemType'
  | 'workspaceName'
  | 'ownerName'
  | 'score'
  | 'verdict'
  | 'riskByChristmas'
  | 'signalCode'
  | 'penalty'
  | 'evidenceText'
  | 'verdictText'
>;

export function groupAuditRows(rows: readonly VerdictRow[]): AuditItem[] {
  const grouped = new Map<number, AuditItem>();

  for (const row of rows) {
    let item = grouped.get(row.auditedItemId);
    if (!item) {
      item = {
        id: row.auditedItemId,
        name: row.itemName,
        type: row.itemType,
        workspace: row.workspaceName,
        owner: row.ownerName ?? null,
        score: row.score,
        verdict: row.verdict,
        riskByChristmas: row.riskByChristmas ?? null,
        signals: [],
      };
      grouped.set(row.auditedItemId, item);
    }

    if (row.signalCode) {
      item.signals.push({
        code: row.signalCode,
        penalty: row.penalty ?? null,
        evidence: row.evidenceText ?? null,
        verdict: row.verdictText ?? null,
      });
    }
  }

  return [...grouped.values()].sort((a, b) => a.score - b.score);
}

export async function loadAuditSnapshot(): Promise<AuditSnapshot> {
  const client = await getRayfinClient();
  const { ItemVerdict, FixStep, Promise: AuditPromise } =
    client.connectors.santaaudit;

  const [rows, fixSteps, promises] = await Promise.all([
    ItemVerdict.select([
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
    ])
      .first(-1)
      .execute(),
    FixStep.select(['signalCode', 'stepOrder', 'stepText'])
      .orderBy({ stepOrder: 'asc' })
      .first(500)
      .execute(),
    AuditPromise.select([
      'auditedItemId',
      'promisedFor',
      'note',
      'status',
      'createdAt',
      'checkedAt',
    ])
      .first(500)
      .execute(),
  ]);

  return {
    items: groupAuditRows(rows),
    fixSteps,
    promises,
  };
}
