import type { ShoeDesignRecord } from '@rayfin-app/shared';

export type GalleryDesign = ShoeDesignRecord & {
  imageUrl?: string;
  reviewNote?: string;
};

const firstPublishedAt = new Date('2026-11-18T00:00:00Z');

export const INITIAL_DESIGNS: GalleryDesign[] = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    name: 'Entry 01 · Teal current',
    image_path: 'community-designs/01-teal-yellow.png',
    imageUrl: '/community-designs/01-teal-yellow.png',
    story: 'White, teal, and yellow panels with a flowing color-block design.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Visible emblem-like marks: review and remove any logos before contest entry.',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    name: 'Entry 02 · Red signal',
    image_path: 'community-designs/02-black-red.png',
    imageUrl: '/community-designs/02-black-red.png',
    story: 'A high-contrast black and red color-blocked pair.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Visible emblem-like marks: review and remove any logos before contest entry.',
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    name: 'Entry 03 · Relationship map',
    image_path: 'community-designs/03-relationships.png',
    imageUrl: '/community-designs/03-relationships.png',
    story: 'A connected-data illustration with a written phrase on the side panels.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Includes wording: check that all text is positive and meets the 12 pt minimum.',
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    name: 'Entry 04 · Blue tide',
    image_path: 'community-designs/04-blue-green-white.png',
    imageUrl: '/community-designs/04-blue-green-white.png',
    story: 'A restrained white and blue design with pale aqua side panels.',
    owner_id: '',
    createdAt: firstPublishedAt,
  },
  {
    id: '00000000-0000-4000-8000-000000000005',
    name: 'Entry 05 · Color in motion',
    image_path: 'community-designs/05-colorful-community.png',
    imageUrl: '/community-designs/05-colorful-community.png',
    story: 'A simple white shoe with bright, colorful details.',
    owner_id: '',
    createdAt: firstPublishedAt,
  },
  {
    id: '00000000-0000-4000-8000-000000000006',
    name: 'Entry 06 · Data pathways',
    image_path: 'community-designs/06-data-patterns.png',
    imageUrl: '/community-designs/06-data-patterns.png',
    story: 'A warm neutral palette with chart-like blocks and a rising line.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Visible emblem-like marks: review and remove any logos before contest entry.',
  },
  {
    id: '00000000-0000-4000-8000-000000000007',
    name: 'Entry 07 · Green and white',
    image_path: 'community-designs/07-green-white.png',
    imageUrl: '/community-designs/07-green-white.png',
    story: 'A green and white color-blocked pair.',
    owner_id: '',
    createdAt: firstPublishedAt,
  },
  {
    id: '00000000-0000-4000-8000-000000000008',
    name: 'Entry 08 · Data step',
    image_path: 'community-designs/08-data-step.png',
    imageUrl: '/community-designs/08-data-step.png',
    story: 'A colorful, chart-and-circuit-inspired design on navy and white panels.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Visible text on the shoe; confirm it is positive and meets the contest text-size rule.',
  },
  {
    id: '00000000-0000-4000-8000-000000000009',
    name: 'Entry 09 · Green mosaic',
    image_path: 'community-designs/09-green-mosaic.png',
    imageUrl: '/community-designs/09-green-mosaic.png',
    story: 'A green geometric pattern with playful character details.',
    owner_id: '',
    createdAt: firstPublishedAt,
    reviewNote: 'Character artwork is visible; review it against the contest rules before entry.',
  },
];
