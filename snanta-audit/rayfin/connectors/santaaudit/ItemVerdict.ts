import { entity, int, role, text } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@entity()
@role('authenticated', 'read')
export class ItemVerdict extends Source({
  schema: 'audit',
  table: 'vw_ItemVerdict',
  primaryKey: [],
}) {
  @int({ column: 'AuditedItemId' }) auditedItemId!: number;
  @text({ column: 'ItemName', max: 256 }) itemName!: string;
  @text({ column: 'ItemType', max: 50 }) itemType!: string;
  @text({ column: 'WorkspaceName', max: 256 }) workspaceName!: string;
  @text({ optional: true, column: 'OwnerName', max: 256 })
  ownerName?: string;
  @text({ optional: true, column: 'OwnerEmail', max: 256 })
  ownerEmail?: string;
  @int({ column: 'Score' }) score!: number;
  @text({ column: 'Verdict', max: 10 }) verdict!: string;
  @int({ optional: true, column: 'RiskByChristmas' })
  riskByChristmas?: number;
  @text({ optional: true, column: 'SignalCode', max: 30 })
  signalCode?: string;
  @int({ optional: true, column: 'Penalty' }) penalty?: number;
  @text({ optional: true, column: 'EvidenceText', max: 400 })
  evidenceText?: string;
  @text({ optional: true, column: 'VerdictText', max: 400 })
  verdictText?: string;
}
