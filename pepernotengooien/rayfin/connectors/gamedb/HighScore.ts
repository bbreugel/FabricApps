import { entity, int, text, date, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class HighScore extends Source({
  schema: 'game',
  table: 'vw_HighScore',
  primaryKey: [],
}) {
  @int({ column: 'HighScoreRank' }) highScoreRank!: number;
  @text({ column: 'PlayerName' }) playerName!: string;
  @int() score!: number;
  @int() catches!: number;
  @int({ column: 'Throws' }) throws!: number;
  @int({ column: 'BestStreak' }) bestStreak!: number;
  @date({ column: 'EndedAt' }) endedAt!: Date;
}
