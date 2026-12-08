import { entity, int, text, decimal, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class CatchRateByWind extends Source({
  schema: 'game',
  table: 'vw_CatchRateByWind',
  primaryKey: [],
}) {
  @text() scope!: string;
  @int({ column: 'WindBucketOrder' }) windBucketOrder!: number;
  @text({ column: 'WindBucket' }) windBucket!: string;
  @int() throws!: number;
  @int() catches!: number;
  @decimal({ optional: true, column: 'CatchRatePct' }) catchRatePct?: number;
}
