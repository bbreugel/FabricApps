import { entity, int, text, date, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class PlayerRun extends Source({
  schema: 'game',
  table: 'vw_PlayerRun',
  primaryKey: [],
}) {
  @int({ column: 'GameRunId' }) gameRunId!: number;
  @text({ optional: true, column: 'PlayerEmail' }) playerEmail?: string;
  @text({ column: 'PlayerName' }) playerName!: string;
  @int() score!: number;
  @int() catches!: number;
  @int({ column: 'ChocolateCatches' }) chocolateCatches!: number;
  @int({ column: 'Throws' }) throws!: number;
  @int({ column: 'BestStreak' }) bestStreak!: number;
  @date({ column: 'EndedAt' }) endedAt!: Date;
  @int({ column: 'IsPersonalBest' }) isPersonalBest!: number;
}
