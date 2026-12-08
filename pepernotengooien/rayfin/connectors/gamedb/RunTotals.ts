import { entity, int, decimal, date, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class RunTotals extends Source({
  schema: 'game',
  table: 'vw_RunTotals',
  primaryKey: [],
}) {
  @int({ column: 'RunsLogged' }) runsLogged!: number;
  @int() players!: number;
  @int({ column: 'PepernotenThrown' }) pepernotenThrown!: number;
  @int({ column: 'PepernotenCaught' }) pepernotenCaught!: number;
  @int({ column: 'ChocolateCaught' }) chocolateCaught!: number;
  @decimal({ optional: true }) catchRatePct?: number;
  @date({ optional: true }) lastRunAt?: Date;
}
