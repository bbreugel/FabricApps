import {
  date,
  entity,
  int,
  role,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
export class ShoeRating {
  @uuid() id!: string;
  @uuid() design_id!: string;
  @int({ min: 1, max: 5 }) rating!: number;
  @text({ max: 512 }) owner_id!: string;
  @date() updatedAt!: Date;
}
