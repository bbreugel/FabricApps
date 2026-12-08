import { entity, int, text, decimal, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class CatchRateByChild extends Source({
  schema: 'game',
  table: 'vw_CatchRateByChild',
  primaryKey: [],
}) {
  @text() scope!: string;
  @int({ column: 'ChildNo' }) childNo!: number;
  @text({ column: 'ChildName' }) childName!: string;
  @int() throws!: number;
  @int() catches!: number;
  @decimal({ optional: true, column: 'CatchRatePct' }) catchRatePct?: number;
}
