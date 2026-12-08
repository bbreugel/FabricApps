import { describe, expect, it } from 'vitest';

import type { ShoeDesignRecord, ShoeRatingRecord } from '@rayfin-app/shared';
import { buildDesignBrief } from './voting';

const designs: ShoeDesignRecord[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Color current',
    image_path: 'color-current.png',
    owner_id: '',
    createdAt: new Date('2026-11-18T00:00:00Z'),
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Data pathways',
    image_path: 'data-pathways.png',
    owner_id: '',
    createdAt: new Date('2026-11-18T00:00:00Z'),
  },
];

const ratings: ShoeRatingRecord[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    design_id: designs[0].id,
    rating: 4,
    owner_id: 'participant-1',
    updatedAt: new Date('2026-11-18T00:00:00Z'),
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    design_id: designs[0].id,
    rating: 5,
    owner_id: 'participant-2',
    updatedAt: new Date('2026-11-18T00:00:00Z'),
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    design_id: designs[1].id,
    rating: 3,
    owner_id: 'participant-1',
    updatedAt: new Date('2026-11-18T00:00:00Z'),
  },
];

describe('buildDesignBrief', () => {
  it('uses the top-rated submitted design and the community survey direction', () => {
    const brief = buildDesignBrief(designs, ratings, [
      {
        main_color: 'Fabric Green',
        color_combo: 'Fabric Green + Black',
        shoe_style: 'Tech / Data Geek',
        data_influence: 2,
        detail_patterns: true,
        detail_ai: false,
        detail_bridge: true,
        detail_community: true,
        detail_message: false,
        favorite_shoe: 'Color current',
      },
      {
        main_color: 'Fabric Green',
        color_combo: 'Fabric Green + Black',
        shoe_style: 'Tech / Data Geek',
        data_influence: 2,
        detail_patterns: true,
        detail_ai: false,
        detail_bridge: true,
        detail_community: false,
        detail_message: false,
        favorite_shoe: 'Color current',
      },
    ]);

    expect(brief.topDesign).toEqual({
      name: 'Color current',
      average: 4.5,
      count: 2,
    });
    expect(brief.color).toBe('Fabric Green');
    expect(brief.palette).toBe('Fabric Green + Black');
    expect(brief.style).toBe('Tech / Data Geek');
    expect(brief.details).toContain(
      'Fabric-inspired colors and data patterns (no logo)'
    );
    expect(brief.details).toContain('A data-to-insight bridge concept');
    expect(brief.prompt).toContain('no product names, logos, or trademarks');
  });

  it('does not invent a top design or community preference without data', () => {
    const brief = buildDesignBrief(designs, [], []);

    expect(brief.topDesign).toBeNull();
    expect(brief.color).toBeNull();
    expect(brief.prompt).toBeNull();
  });
});
