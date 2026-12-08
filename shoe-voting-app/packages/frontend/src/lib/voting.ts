import type {
  DesignSurveyRecord,
  ShoeDesignRecord,
  ShoeRatingRecord,
} from '@rayfin-app/shared';

export const MAIN_COLOR_OPTIONS = [
  'Fabric Green',
  'Fabric Orange',
  'Black',
  'White',
  'Blue',
  'Something completely different',
] as const;

export const COLOR_COMBINATIONS = [
  'Fabric Green + Black',
  'Fabric Green + White',
  'Fabric Green + Fabric Orange',
  'Black + Fabric Orange',
  'White + Fabric Orange',
  'Surprise me!',
] as const;

export const STYLE_OPTIONS = [
  'Clean & Minimal',
  'Futuristic & AI-inspired',
  'Colorful & Creative',
  'Tech / Data Geek',
  'Data & Business Bridge',
  'Bold statement shoe',
] as const;

export const DETAIL_OPTIONS = [
  {
    field: 'detail_patterns',
    label: 'Fabric-inspired colors and data patterns (no logo)',
  },
  { field: 'detail_ai', label: 'AI-inspired shapes' },
  { field: 'detail_bridge', label: 'A data-to-insight bridge concept' },
  { field: 'detail_community', label: 'Community and collaboration details' },
  { field: 'detail_message', label: 'A positive, personalized message' },
] as const;

export interface SurveyAnswers {
  main_color: string;
  color_combo: string;
  shoe_style: string;
  data_influence: number;
  detail_patterns: boolean;
  detail_ai: boolean;
  detail_bridge: boolean;
  detail_community: boolean;
  detail_message: boolean;
  favorite_shoe: string;
}

export type SurveyRecord = Omit<
  DesignSurveyRecord,
  | 'detail_patterns'
  | 'detail_ai'
  | 'detail_bridge'
  | 'detail_community'
  | 'detail_message'
  | 'updatedAt'
> & {
  detail_patterns: boolean | 'true' | 'false';
  detail_ai: boolean | 'true' | 'false';
  detail_bridge: boolean | 'true' | 'false';
  detail_community: boolean | 'true' | 'false';
  detail_message: boolean | 'true' | 'false';
  updatedAt: Date | string;
};

export function readBoolean(value: boolean | 'true' | 'false'): boolean {
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;
  throw new Error('Invalid boolean in data response');
}

export async function stableUuid(seed: string): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed))
  ).slice(0, 16);
  digest[6] = (digest[6] & 0x0f) | 0x50;
  digest[8] = (digest[8] & 0x3f) | 0x80;
  const hex = Array.from(digest, (byte) =>
    byte.toString(16).padStart(2, '0')
  ).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function mostSelected(values: string[]): string | null {
  if (!values.length) return null;
  const counts = new Map<string, number>();
  for (const value of values) {
    const normalized = value.trim();
    if (normalized) counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
  }
  const highest = Math.max(0, ...counts.values());
  if (!highest) return null;
  return [...counts.entries()]
    .filter(([, count]) => count === highest)
    .map(([value]) => value)
    .join(' / ');
}

function booleanChoice(
  surveys: SurveyAnswers[],
  key: keyof SurveyAnswers
): string[] {
  return surveys
    .filter((survey) => survey[key] === true)
    .map(() => 'selected');
}

export interface DesignBriefSummary {
  designCount: number;
  ratingCount: number;
  surveyCount: number;
  topDesign: { name: string; average: number; count: number } | null;
  favorite: string | null;
  color: string | null;
  palette: string | null;
  style: string | null;
  influence: string | null;
  details: string[];
  prompt: string | null;
}

export function buildDesignBrief(
  designs: ShoeDesignRecord[],
  ratings: ShoeRatingRecord[],
  surveys: SurveyAnswers[]
): DesignBriefSummary {
  const byDesign = new Map<string, number[]>();
  for (const rating of ratings) {
    const current = byDesign.get(rating.design_id) ?? [];
    current.push(rating.rating);
    byDesign.set(rating.design_id, current);
  }

  const topDesign = designs
    .map((design) => {
      const values = byDesign.get(design.id) ?? [];
      return values.length
        ? {
            name: design.name,
            average:
              values.reduce((sum, value) => sum + value, 0) / values.length,
            count: values.length,
          }
        : null;
    })
    .filter((value): value is NonNullable<typeof value> => value !== null)
    .sort(
      (left, right) =>
        right.average - left.average || right.count - left.count
    )[0] ?? null;

  const color = mostSelected(surveys.map((survey) => survey.main_color));
  const palette = mostSelected(surveys.map((survey) => survey.color_combo));
  const style = mostSelected(surveys.map((survey) => survey.shoe_style));
  const influence = mostSelected(
    surveys.map((survey) =>
      survey.data_influence === 1
        ? 'Subtle data details'
        : survey.data_influence === 2
          ? 'Clearly data-inspired'
          : survey.data_influence === 3
            ? 'Bold, full data theme'
            : ''
    )
  );
  const favorite = mostSelected(surveys.map((survey) => survey.favorite_shoe));
  const details = DETAIL_OPTIONS.filter(
    ({ field }) => booleanChoice(surveys, field).length > surveys.length / 2
  ).map(({ label }) => label);

  const preferences = [
    color && `main color: ${color}`,
    palette && `color combination: ${palette}`,
    style && `style: ${style}`,
    influence && `data influence: ${influence}`,
    details.length && `special details: ${details.join(', ')}`,
    favorite && `community favorite: ${favorite}`,
  ].filter((value): value is string => Boolean(value));
  const prompt = preferences.length
    ? [
        'Create an original, bold shoe concept guided by the community survey.',
        topDesign
          ? `Use the top-rated entry “${topDesign.name}” as inspiration (${topDesign.average.toFixed(1)} out of 5 from ${topDesign.count} rating${topDesign.count === 1 ? '' : 's'}).`
          : '',
        `Community direction: ${preferences.join('; ')}.`,
        'Contest rules: no product names, logos, or trademarks. Keep it positive and inclusive. Use bold, solid graphics on transparent backgrounds; customize the side panels, tongue, heel, and toe box only. Leave laces and soles untouched; avoid fine detail and gradients. Prepare type at 12 pt or larger and artwork at 300 dpi or higher; CMYK is preferred.',
      ]
        .filter(Boolean)
        .join(' ')
    : null;

  return {
    designCount: designs.length,
    ratingCount: ratings.length,
    surveyCount: surveys.length,
    topDesign,
    favorite,
    color,
    palette,
    style,
    influence,
    details,
    prompt,
  };
}
