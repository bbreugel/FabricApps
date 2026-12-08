import {
  date,
  entity,
  role,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create', {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
export class ShoeDesign {
  @uuid() id!: string;
  @text({ min: 1, max: 99 }) name!: string;
  @text({ optional: true, max: 2000 }) story?: string;
  @text({ min: 1, max: 255 }) image_path!: string;
  @text({ max: 512 }) owner_id!: string;
  @date() createdAt!: Date;
}
