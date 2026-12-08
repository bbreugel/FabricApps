import { entity, int, text, boolean, date, role } from '@microsoft/rayfin-core';
import { Source } from '@microsoft/rayfin-connectors';

@role('authenticated', ['read'])
@entity()
export class ThrowAnalysis extends Source({
  schema: 'game',
  table: 'vw_ThrowAnalysis',
  primaryKey: [],
}) {
  @int({ column: 'GameThrowId' }) gameThrowId!: number;
  @int({ column: 'GameRunId' }) gameRunId!: number;
  @text({ optional: true, column: 'PlayerEmail' }) playerEmail?: string;
  @text({ column: 'PlayerName' }) playerName!: string;
  @date({ column: 'EndedAt' }) endedAt!: Date;
  @int({ column: 'ThrowNo' }) throwNo!: number;
  @int({ column: 'AngleDeg' }) angleDeg!: number;
  @int() speed!: number;
  @int() wind!: number;
  @text({ column: 'WindBucket' }) windBucket!: string;
  @int({ column: 'WindBucketOrder' }) windBucketOrder!: number;
  @boolean({ column: 'IsChocolate' }) isChocolate!: boolean;
  @boolean({ column: 'IsCaught' }) isCaught!: boolean;
  @int({ optional: true, column: 'ChildNo' }) childNo?: number;
  @text({ optional: true, column: 'ChildName' }) childName?: string;
  @int({ column: 'EndX' }) endX!: number;
  @int({ column: 'EndY' }) endY!: number;
  @int({ column: 'FlightMs' }) flightMs!: number;
}
