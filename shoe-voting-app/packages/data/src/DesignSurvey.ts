import {
  boolean,
  date,
  entity,
  int,
  role,
  set,
  text,
  uuid,
} from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', ['create', 'update', 'delete'], {
  policy: (claims, item) => claims.sub.eq(item.owner_id),
})
export class DesignSurvey {
  @uuid() id!: string;
  @set(
    'Fabric Green',
    'Fabric Orange',
    'Black',
    'White',
    'Blue',
    'Something completely different'
  )
  main_color!:
    | 'Fabric Green'
    | 'Fabric Orange'
    | 'Black'
    | 'White'
    | 'Blue'
    | 'Something completely different';
  @set(
    'Fabric Green + Black',
    'Fabric Green + White',
    'Fabric Green + Fabric Orange',
    'Black + Fabric Orange',
    'White + Fabric Orange',
    'Surprise me!'
  )
  color_combo!:
    | 'Fabric Green + Black'
    | 'Fabric Green + White'
    | 'Fabric Green + Fabric Orange'
    | 'Black + Fabric Orange'
    | 'White + Fabric Orange'
    | 'Surprise me!';
  @set(
    'Clean & Minimal',
    'Futuristic & AI-inspired',
    'Colorful & Creative',
    'Tech / Data Geek',
    'Data & Business Bridge',
    'Bold statement shoe'
  )
  shoe_style!:
    | 'Clean & Minimal'
    | 'Futuristic & AI-inspired'
    | 'Colorful & Creative'
    | 'Tech / Data Geek'
    | 'Data & Business Bridge'
    | 'Bold statement shoe';
  @int({ min: 1, max: 3 }) data_influence!: number;
  @boolean() detail_patterns!: boolean;
  @boolean() detail_ai!: boolean;
  @boolean() detail_bridge!: boolean;
  @boolean() detail_community!: boolean;
  @boolean() detail_message!: boolean;
  @text({ min: 1, max: 99 }) favorite_shoe!: string;
  @text({ max: 512 }) owner_id!: string;
  @date() updatedAt!: Date;
}
