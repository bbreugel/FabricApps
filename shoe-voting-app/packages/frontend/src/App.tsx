import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Clipboard,
  ImagePlus,
  Moon,
  Palette,
  Sun,
  Trophy,
} from 'lucide-react';
import type {
  ShoeDesignRecord,
  ShoeRatingRecord,
} from '@rayfin-app/shared';

import { DesignQuestionnaire } from '@/components/DesignQuestionnaire';
import { DesignSubmission } from '@/components/DesignSubmission';
import { ShoeArtwork } from '@/components/ShoeArtwork';
import { useAuth } from '@/hooks/auth.context';
import { useTheme } from '@/hooks/theme.context';
import { getRayfinClient } from '@/lib/rayfin-client';
import { INITIAL_DESIGNS, type GalleryDesign } from '@/lib/initial-designs';
import {
  buildDesignBrief,
  readBoolean,
  stableUuid,
  type SurveyAnswers,
  type SurveyRecord,
} from '@/lib/voting';

type Page = 'gallery' | 'survey' | 'submit' | 'brief';
type LoadState = 'loading' | 'ready' | 'error';

const ratingFields = ['id', 'design_id', 'rating', 'owner_id', 'updatedAt'] as const;
const designFields = [
  'id',
  'name',
  'story',
  'image_path',
  'owner_id',
  'createdAt',
] as const;
const surveyFields = [
  'id',
  'main_color',
  'color_combo',
  'shoe_style',
  'data_influence',
  'detail_patterns',
  'detail_ai',
  'detail_bridge',
  'detail_community',
  'detail_message',
  'favorite_shoe',
  'owner_id',
  'updatedAt',
] as const;

async function loadDesigns(): Promise<ShoeDesignRecord[]> {
  const client = await getRayfinClient();
  const results: ShoeDesignRecord[] = [];
  let cursor: string | undefined;
  do {
    let query = client.data.ShoeDesign.select(designFields).first(100);
    if (cursor) query = query.after(cursor);
    const page = await query.executePaginated();
    results.push(
      ...page.items.map((design) => ({
        ...design,
        createdAt: toDate(design.createdAt),
      }))
    );
    cursor = page.hasNextPage ? page.endCursor : undefined;
  } while (cursor);
  return results;
}

async function loadRatings(): Promise<ShoeRatingRecord[]> {
  const client = await getRayfinClient();
  const results: ShoeRatingRecord[] = [];
  let cursor: string | undefined;
  do {
    let query = client.data.ShoeRating.select(ratingFields).first(100);
    if (cursor) query = query.after(cursor);
    const page = await query.executePaginated();
    results.push(
      ...page.items.map((rating) => ({
        ...rating,
        updatedAt: toDate(rating.updatedAt),
      }))
    );
    cursor = page.hasNextPage ? page.endCursor : undefined;
  } while (cursor);
  return results;
}

async function loadSurveys(): Promise<SurveyRecord[]> {
  const client = await getRayfinClient();
  const results: SurveyRecord[] = [];
  let cursor: string | undefined;
  do {
    let query = client.data.DesignSurvey.select(surveyFields).first(100);
    if (cursor) query = query.after(cursor);
    const page = await query.executePaginated();
    results.push(...page.items.map((survey) => ({ ...survey })));
    cursor = page.hasNextPage ? page.endCursor : undefined;
  } while (cursor);
  return results;
}

function toDate(value: Date | string): Date {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new Error('The gallery returned an invalid date. Refresh and try again.');
  }
  return date;
}

function answersFromSurvey(survey: SurveyRecord): SurveyAnswers {
  return {
    main_color: survey.main_color,
    color_combo: survey.color_combo,
    shoe_style: survey.shoe_style,
    data_influence: survey.data_influence,
    detail_patterns: readBoolean(survey.detail_patterns),
    detail_ai: readBoolean(survey.detail_ai),
    detail_bridge: readBoolean(survey.detail_bridge),
    detail_community: readBoolean(survey.detail_community),
    detail_message: readBoolean(survey.detail_message),
    favorite_shoe: survey.favorite_shoe,
  };
}

function formatAverage(value: number): string {
  return value.toLocaleString(undefined, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

function Metric({
  value,
  label,
}: {
  value: string | number;
  label: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-400 py-300">
      <p className="font-heading text-600 font-bold">{value}</p>
      <p className="text-200 text-muted-foreground">{label}</p>
    </div>
  );
}

function App() {
  const { session } = useAuth();
  const { isDark, toggleTheme } = useTheme();
  const ownerId = session?.user?.id ?? '';
  const [page, setPage] = useState<Page>('gallery');
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [designs, setDesigns] = useState<GalleryDesign[]>(INITIAL_DESIGNS);
  const [ratings, setRatings] = useState<ShoeRatingRecord[]>([]);
  const [surveys, setSurveys] = useState<SurveyAnswers[]>([]);
  const [mySurvey, setMySurvey] = useState<SurveyRecord | null>(null);
  const [savingRating, setSavingRating] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [surveyError, setSurveyError] = useState<string | null>(null);
  const [surveySaved, setSurveySaved] = useState(false);
  const [savingSurvey, setSavingSurvey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const [storedDesigns, allRatings, surveyRows] = await Promise.all([
        loadDesigns(),
        loadRatings(),
        loadSurveys(),
      ]);
      const sortedDesigns = storedDesigns.sort(
        (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
      );
      setDesigns([
        ...INITIAL_DESIGNS,
        ...sortedDesigns.map((design) => ({ ...design })),
      ]);
      setRatings(allRatings);
      setSurveys(surveyRows.map(answersFromSurvey));
      const currentSurvey = surveyRows.find(
        (survey) => survey.owner_id === ownerId
      );
      setMySurvey(currentSurvey ?? null);
      setLoadState('ready');
    } catch (error) {
      console.error('Gallery data could not be loaded.', error);
      setLoadError(
        'The gallery or saved responses could not be loaded. Check your connection and sign-in permissions, then try again.'
      );
      setLoadState('error');
    }
  }, [ownerId]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void refresh();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  const ownRatings = useMemo(
    () =>
      new Map(
        ratings
          .filter((rating) => rating.owner_id === ownerId)
          .map((rating) => [rating.design_id, rating.rating])
      ),
    [ratings, ownerId]
  );
  const brief = useMemo(
    () => buildDesignBrief(designs, ratings, surveys),
    [designs, ratings, surveys]
  );

  async function saveRating(designId: string, value: number) {
    if (!ownerId || savingRating) return;
    setSavingRating(designId);
    setRatingError(null);
    try {
      const client = await getRayfinClient();
      const id = await stableUuid(`shoe-rating:${ownerId}:${designId}`);
      const current = await client.data.ShoeRating.findById(id);
      const rating = {
        id,
        design_id: designId,
        rating: value,
        owner_id: ownerId,
        updatedAt: new Date(),
      };
      if (current) {
        await client.data.ShoeRating.update({ id }, rating);
      } else {
        await client.data.ShoeRating.create(rating);
      }
      await refresh();
    } catch (error) {
      console.error('The rating could not be saved.', error);
      setRatingError(
        'Your rating could not be saved. Check your connection and sign-in permissions, then try again.'
      );
    } finally {
      setSavingRating(null);
    }
  }

  async function saveSurvey(answers: SurveyAnswers) {
    if (!ownerId || savingSurvey) return;
    setSavingSurvey(true);
    setSurveyError(null);
    setSurveySaved(false);
    try {
      const client = await getRayfinClient();
      const id =
        mySurvey?.id ?? (await stableUuid(`shoe-survey:${ownerId}`));
      const answersWithOwner = {
        ...answers,
        owner_id: ownerId,
        updatedAt: new Date(),
      };
      const existing = mySurvey ?? (await client.data.DesignSurvey.findById(id));
      if (existing) {
        await client.data.DesignSurvey.update({ id }, answersWithOwner);
      } else {
        await client.data.DesignSurvey.create({ id, ...answersWithOwner });
      }
      await refresh();
      setSurveySaved(true);
    } catch (error) {
      console.error('The questionnaire could not be saved.', error);
      setSurveyError(
        'Your questionnaire could not be saved. Check your connection and sign-in permissions, then try again.'
      );
    } finally {
      setSavingSurvey(false);
    }
  }

  const navigation: { id: Page; label: string }[] = [
    { id: 'gallery', label: 'Rate designs' },
    { id: 'survey', label: 'Design survey' },
    { id: 'submit', label: 'Submit a design' },
    { id: 'brief', label: 'Community brief' },
  ];

  async function copyBrief() {
    if (!brief.prompt) return;
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(brief.prompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopyError('Clipboard access is unavailable in this browser.');
    }
  }

  return (
    <main className="min-h-full bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-300 px-400 py-300 sm:px-700">
          <a
            href="#gallery"
            className="flex items-center gap-200 rounded-lg text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            onClick={(event) => {
              event.preventDefault();
              setPage('gallery');
            }}
          >
            <span className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground">
              <span aria-hidden="true" className="text-500">👟</span>
            </span>
            <span>
              <span className="block font-heading text-400 font-bold">
                Data Kicks
              </span>
              <span className="block text-200 text-muted-foreground">
                Community design vote
              </span>
            </span>
          </a>
          <div className="flex items-center gap-200">
            <span className="hidden text-200 text-muted-foreground sm:inline">
              Signed in to vote
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              className="grid size-10 place-items-center rounded-full border border-border bg-background text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
              title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            >
              {isDark ? (
                <Sun className="icon-size-200" />
              ) : (
                <Moon className="icon-size-200" />
              )}
            </button>
          </div>
        </div>
        <nav
          aria-label="Main navigation"
          className="mx-auto flex max-w-7xl gap-100 overflow-x-auto px-400 sm:px-700"
        >
          {navigation.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setPage(item.id)}
              aria-current={page === item.id ? 'page' : undefined}
              className={`shrink-0 rounded-t-lg border-b-2 px-300 py-300 text-300 font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                page === item.id
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      <div className="mx-auto max-w-7xl px-400 py-600 sm:px-700 sm:py-800">
        <section className="mb-600 overflow-hidden rounded-3xl border border-border bg-card">
          <div className="grid gap-500 bg-[radial-gradient(ellipse_at_top_right,var(--color-accent),transparent_60%)] px-500 py-600 sm:px-800 sm:py-700 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="max-w-3xl">
              <p className="mb-200 text-200 font-bold uppercase tracking-[0.18em] text-primary">
                Data Kicks · Design the next pair
              </p>
              <h1 className="font-heading text-hero-800 leading-hero-800 font-bold sm:text-hero-900 sm:leading-hero-900">
                Every vote moves the design forward.
              </h1>
              <p className="mt-300 max-w-2xl text-400 leading-500 text-muted-foreground">
                Rate the shoe ideas, share the details you want to see, and turn
                the community’s choices into a contest-ready creative brief.
              </p>
              <p className="mt-300 text-300 font-semibold text-primary">
                Voting closes Dec 4 at 11:59 PM PT · Winners announced Dec 8 by 5 PM PT
              </p>
            </div>
            <div className="grid grid-cols-3 gap-200 lg:min-w-80">
              <Metric value={brief.designCount} label="designs" />
              <Metric value={brief.ratingCount} label="ratings" />
              <Metric value={brief.surveyCount} label="responses" />
            </div>
          </div>
        </section>

        <div
          role="note"
          className="mb-600 flex gap-300 rounded-xl border border-orange/40 bg-accent p-400 text-300 leading-300 text-accent-foreground"
        >
          <span aria-hidden="true">ⓘ</span>
          <p>
            Contest reminder: shoe artwork must not include product names,
            logos, or trademarks. Some attached starter designs visibly include
            emblem-like marks or wording, so review those before using them as
            contest entries. Likes here are app ratings, not official contest votes.
          </p>
        </div>

        {loadState === 'loading' ? (
          <section
            aria-label="Loading gallery"
            className="rounded-2xl border border-border bg-card p-700 text-center text-300 text-muted-foreground"
          >
            <span className="animate-pulse">Loading designs and community responses…</span>
          </section>
        ) : null}
        {loadState === 'error' ? (
          <section className="rounded-2xl border border-destructive/40 bg-card p-600">
            <p className="text-400 font-semibold">Couldn’t load the contest data.</p>
            <p role="alert" className="mt-200 text-300 text-muted-foreground">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => {
                setLoadState('loading');
                setLoadError(null);
                void refresh();
              }}
              className="mt-400 h-10 rounded-full bg-primary px-500 text-300 font-semibold text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Try again
            </button>
          </section>
        ) : null}

        {loadState === 'ready' && page === 'gallery' ? (
          <section aria-labelledby="gallery-heading">
            <div className="mb-500 flex flex-wrap items-end justify-between gap-300">
              <div>
                <p className="text-200 font-bold uppercase tracking-[0.16em] text-primary">
                  The gallery
                </p>
                <h2
                  id="gallery-heading"
                  className="mt-100 font-heading text-hero-700 leading-hero-700 font-bold"
                >
                  Give each design a 1–5 rating
                </h2>
                <p className="mt-100 text-300 text-muted-foreground">
                  Your rating can be changed later. Results update the community brief.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPage('submit')}
                className="inline-flex h-10 items-center gap-200 rounded-full border border-border bg-card px-400 text-300 font-semibold transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ImagePlus className="icon-size-200" />
                Add a design
              </button>
            </div>

            {ratingError ? (
              <p role="alert" className="mb-400 rounded-lg bg-destructive/10 p-300 text-300 text-destructive">
                {ratingError}
              </p>
            ) : null}
            <div className="grid gap-500 sm:grid-cols-2 xl:grid-cols-3">
              {designs.map((design) => {
                const values = ratings
                  .filter((rating) => rating.design_id === design.id)
                  .map((rating) => rating.rating);
                const average = values.length
                  ? values.reduce((sum, value) => sum + value, 0) / values.length
                  : null;
                const myRating = ownRatings.get(design.id) ?? 0;
                return (
                  <article
                    key={design.id}
                    className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm"
                  >
                    {design.imageUrl ? (
                      <div className="flex aspect-video items-center justify-center overflow-hidden bg-muted p-300">
                        <img
                          src={design.imageUrl}
                          alt={design.name}
                          className="h-full w-full object-contain"
                          loading="lazy"
                        />
                      </div>
                    ) : (
                      <ShoeArtwork imagePath={design.image_path} name={design.name} />
                    )}
                    <div className="space-y-300 p-400">
                      <div>
                        <div className="flex items-start justify-between gap-200">
                          <h3 className="font-heading text-400 font-bold">
                            {design.name}
                          </h3>
                          {average !== null ? (
                            <span className="shrink-0 rounded-full bg-accent px-200 py-100 text-200 font-semibold text-accent-foreground">
                              {formatAverage(average)} / 5
                            </span>
                          ) : null}
                        </div>
                        {design.story ? (
                          <p className="mt-100 text-300 leading-300 text-muted-foreground">
                            {design.story}
                          </p>
                        ) : null}
                        {design.reviewNote ? (
                          <p className="mt-200 rounded-lg bg-accent p-200 text-200 leading-200 text-accent-foreground">
                            Rule check: {design.reviewNote}
                          </p>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-200 border-t border-border pt-300">
                        <div
                          role="group"
                          aria-label={`Rate ${design.name}`}
                          className="flex items-center gap-100"
                        >
                          {[1, 2, 3, 4, 5].map((value) => (
                            <button
                              key={value}
                              type="button"
                              onClick={() => void saveRating(design.id, value)}
                              disabled={savingRating !== null}
                              aria-label={`${value} out of 5 stars`}
                              aria-pressed={myRating === value}
                              title={`${value} out of 5`}
                              className={`grid size-9 place-items-center rounded-lg text-500 transition hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-wait disabled:opacity-50 ${
                                myRating >= value
                                  ? 'text-orange'
                                  : 'text-muted-foreground'
                              }`}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                        <span className="shrink-0 text-200 text-muted-foreground">
                          {values.length} {values.length === 1 ? 'rating' : 'ratings'}
                        </span>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
            {designs.length === 0 ? (
              <p className="rounded-xl border border-border bg-card p-600 text-center text-300 text-muted-foreground">
                No designs yet. Submit the first shoe to start the gallery.
              </p>
            ) : null}
          </section>
        ) : null}

        {loadState === 'ready' && page === 'survey' ? (
          <section className="rounded-2xl border border-border bg-card p-500 sm:p-700">
            <div className="mb-600 max-w-3xl">
              <p className="text-200 font-bold uppercase tracking-[0.16em] text-primary">
                Your creative direction
              </p>
              <h2 className="mt-100 font-heading text-hero-700 leading-hero-700 font-bold">
                Help shape the next shoe
              </h2>
              <p className="mt-200 text-300 leading-300 text-muted-foreground">
                Share color, style, and detail preferences. We use the responses
                to write a practical brief, not to generate or submit artwork
                automatically. Please don’t request logos or trademarks.
              </p>
            </div>
            <DesignQuestionnaire
              survey={mySurvey}
              designs={designs}
              pending={savingSurvey}
              error={surveyError}
              saved={surveySaved}
              onSave={saveSurvey}
            />
          </section>
        ) : null}

        {loadState === 'ready' && page === 'submit' ? (
          <section className="rounded-2xl border border-border bg-card p-500 sm:p-700">
            <div className="mb-600 max-w-3xl">
              <p className="text-200 font-bold uppercase tracking-[0.16em] text-primary">
                Add to the gallery
              </p>
              <h2 className="mt-100 font-heading text-hero-700 leading-hero-700 font-bold">
                Share your shoe design
              </h2>
              <p className="mt-200 text-300 leading-300 text-muted-foreground">
                Upload your PNG or JPEG with a short story. Artwork must use
                graphics on transparent backgrounds; customize side panels,
                tongue, heel, and toe box only. Keep details bold and solid,
                avoid gradients, and prepare any text at 12 pt or larger and
                artwork at 300 dpi or higher (CMYK preferred).
              </p>
            </div>
            <DesignSubmission ownerId={ownerId} onSubmitted={() => void refresh()} />
          </section>
        ) : null}

        {loadState === 'ready' && page === 'brief' ? (
          <section className="rounded-2xl border border-border bg-card p-500 sm:p-700">
            <div className="mb-600 flex items-start gap-300">
              <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent text-accent-foreground">
                <Trophy className="icon-size-300" />
              </span>
              <div>
                <p className="text-200 font-bold uppercase tracking-[0.16em] text-primary">
                  Votes + survey preferences
                </p>
                <h2 className="mt-100 font-heading text-hero-700 leading-hero-700 font-bold">
                  Community design brief
                </h2>
                <p className="mt-200 text-300 leading-300 text-muted-foreground">
                  This brief is calculated from saved ratings and questionnaire
                  responses. Preferences are shown only when the community has
                  provided them.
                </p>
              </div>
            </div>

            <div className="grid gap-400 sm:grid-cols-2 xl:grid-cols-3">
              <div className="rounded-xl border border-border bg-background p-400">
                <p className="text-200 text-muted-foreground">Top-rated design</p>
                {brief.topDesign ? (
                  <>
                    <p className="mt-100 text-400 font-semibold">
                      {brief.topDesign.name}
                    </p>
                    <p className="mt-100 text-300 text-primary">
                      {formatAverage(brief.topDesign.average)} / 5 ·{' '}
                      {brief.topDesign.count}{' '}
                      {brief.topDesign.count === 1 ? 'rating' : 'ratings'}
                    </p>
                  </>
                ) : (
                  <p className="mt-100 text-300 text-muted-foreground">
                    No ratings yet.
                  </p>
                )}
              </div>
              <div className="rounded-xl border border-border bg-background p-400">
                <p className="text-200 text-muted-foreground">Leading color</p>
                <p className="mt-100 text-400 font-semibold">
                  {brief.color ?? 'Waiting for responses'}
                </p>
                <p className="mt-200 text-200 text-muted-foreground">Palette</p>
                <p className="mt-100 text-300">{brief.palette ?? 'Not set yet'}</p>
              </div>
              <div className="rounded-xl border border-border bg-background p-400">
                <p className="text-200 text-muted-foreground">Style direction</p>
                <p className="mt-100 text-400 font-semibold">
                  {brief.style ?? 'Waiting for responses'}
                </p>
                <p className="mt-200 text-200 text-muted-foreground">
                  Data influence
                </p>
                <p className="mt-100 text-300">
                  {brief.influence ?? 'Not set yet'}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-background p-400 sm:col-span-2 xl:col-span-3">
                <p className="text-200 text-muted-foreground">
                  Special details favored by more than half of respondents
                </p>
                {brief.details.length ? (
                  <div className="mt-200 flex flex-wrap gap-200">
                    {brief.details.map((detail) => (
                      <span
                        key={detail}
                        className="rounded-full bg-primary/10 px-300 py-100 text-300 font-medium text-primary"
                      >
                        {detail}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-100 text-300 text-muted-foreground">
                    No detail has reached a community majority yet.
                  </p>
                )}
                <p className="mt-300 text-200 text-muted-foreground">
                  Most-picked favorite: {brief.favorite ?? 'Not set yet'}
                </p>
              </div>
            </div>

            <div className="mt-500 rounded-2xl bg-muted p-400 sm:p-500">
              <div className="flex flex-wrap items-center justify-between gap-300">
                <div>
                  <h3 className="font-heading text-400 font-bold">
                    Contest-ready creative prompt
                  </h3>
                  <p className="mt-100 text-200 text-muted-foreground">
                    Includes the official design constraints to help keep the
                    next concept eligible.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyBrief()}
                  disabled={!brief.prompt}
                  className="inline-flex h-10 items-center gap-200 rounded-full bg-primary px-400 text-300 font-semibold text-primary-foreground transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copied ? (
                    <Check className="icon-size-200" />
                  ) : (
                    <Clipboard className="icon-size-200" />
                  )}
                  {copied ? 'Copied' : 'Copy prompt'}
                </button>
              </div>
              {brief.prompt ? (
                <p className="mt-400 rounded-xl border border-border bg-card p-400 text-300 leading-500">
                  {brief.prompt}
                </p>
              ) : (
                <p className="mt-400 rounded-xl border border-border bg-card p-400 text-300 text-muted-foreground">
                  Save a questionnaire response to generate a design brief.
                </p>
              )}
              {copyError ? (
                <p role="alert" className="mt-200 text-300 text-destructive">
                  {copyError}
                </p>
              ) : null}
            </div>

            <div className="mt-500 flex items-start gap-300 rounded-xl border border-orange/40 bg-accent p-400 text-300 leading-300 text-accent-foreground">
              <Palette className="icon-size-200 mt-100 shrink-0" />
              <p>
                Design guidance: no product names, logos, or trademarks; keep
                the concept positive and inclusive. Customize the side panels,
                tongue, heel, and toe box—not the laces or soles. Use bold,
                solid graphics (no fine details or gradients); 12 pt+ text,
                300 dpi+ artwork, CMYK preferred. Blank areas print white.
              </p>
            </div>
          </section>
        ) : null}

        <footer className="mt-800 border-t border-border pt-400 text-center text-200 text-muted-foreground">
          Community feedback shapes a concept; official winners are selected by
          the contest judges. App ratings are not official contest votes.
        </footer>
      </div>
    </main>
  );
}

export default App;
