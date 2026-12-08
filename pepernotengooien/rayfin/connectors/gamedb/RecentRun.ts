import { entity, int, text, date, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class RecentRun extends Source({
  schema: 'game',
  table: 'vw_RecentRun',
  primaryKey: [],
}) {
  @int({ column: 'GameRunId' }) gameRunId!: number;
  @text({ column: 'PlayerName' }) playerName!: string;
  @int() score!: number;
  @int() catches!: number;
  @int({ column: 'Throws' }) throws!: number;
  @date({ column: 'EndedAt' }) endedAt!: Date;
}
