import { useState, type FormEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Ban,
  Building2,
  CalendarDays,
  Car,
  Coffee,
  Cloud,
  CloudRain,
  CloudSun,
  Gauge,
  Handshake,
  House,
  MapPin,
  Moon,
  RefreshCw,
  Sparkles,
  Snowflake,
  Sun,
  Target,
  Thermometer,
  type LucideIcon,
  Users,
} from 'lucide-react';

import type { AppFunctionsSchema } from '@rayfin-app/functions/types';
import { getRayfinClient } from '@/lib/rayfin-client';
import { useTheme } from '@/hooks/theme.context';

type AdviceOutput = AppFunctionsSchema['getCommuteAdvice']['output'];
type AdviceSuccess = Extract<AdviceOutput, { ok: true }>;
type AdviceFailure = Extract<AdviceOutput, { ok: false }>;
type WorkPreference = 'home' | 'office' | 'either';
type OfficeReason =
  | 'meeting'
  | 'team-day'
  | 'workshop'
  | 'social'
  | 'no-particular-reason';
type CommuteBand = 'under-10' | '10-25' | '25-50' | 'over-50';

const workPreferences: {
  value: WorkPreference;
  label: string;
  Icon: LucideIcon;
}[] = [
  { value: 'home', label: 'Home', Icon: House },
  { value: 'office', label: 'Office', Icon: Building2 },
  { value: 'either', label: 'Either', Icon: CloudSun },
];

const officeReasons: {
  value: OfficeReason;
  label: string;
  Icon: LucideIcon;
}[] = [
  { value: 'team-day', label: 'Team', Icon: Users },
  { value: 'meeting', label: 'Meeting', Icon: Handshake },
  { value: 'workshop', label: 'Workshop', Icon: Target },
  { value: 'social', label: 'Social', Icon: Coffee },
  { value: 'no-particular-reason', label: 'No reason', Icon: Ban },
];

const commuteBands: { value: CommuteBand; label: string }[] = [
  { value: 'under-10', label: '< 10 km' },
  { value: '10-25', label: '10–25 km' },
  { value: '25-50', label: '25–50 km' },
  { value: 'over-50', label: '50+ km' },
];

function App() {
  const { isDark, toggleTheme } = useTheme();
  const [workPreference, setWorkPreference] = useState<WorkPreference | ''>('');
  const [officeReason, setOfficeReason] = useState<OfficeReason | ''>('');
  const [officeImportance, setOfficeImportance] = useState(3);
  const [commuteBand, setCommuteBand] = useState<CommuteBand | ''>('');
  const [advice, setAdvice] = useState<AdviceSuccess | null>(null);
  const [pendingAdvice, setPendingAdvice] = useState<AdviceSuccess | null>(null);
  const [revealedSignalCount, setRevealedSignalCount] = useState(0);
  const [error, setError] = useState<AdviceFailure | { message: string } | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAdvice(null);
    setPendingAdvice(null);
    setRevealedSignalCount(0);
    setError(null);
    setIsLoading(true);

    try {
      if (!workPreference || !officeReason || !commuteBand) {
        setError({
          message:
            'Choose where you work best, why you might go in, and your commute distance before checking conditions.',
        });
        return;
      }

      const client = await getRayfinClient();
      const result = await client.functions.getCommuteAdvice.invoke({
        request: {
          workPreference,
          officeReason,
          officeImportance,
          commuteBand,
        },
      });

      if (result.ok) {
        setPendingAdvice(result);
        for (let signal = 1; signal <= 4; signal += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 180));
          setRevealedSignalCount(signal);
        }
        setAdvice(result);
        setPendingAdvice(null);
      } else {
        setError(result);
      }
    } catch {
      setError({
        message:
          'This check could not be completed. Check your connection and try again.',
      });
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="min-h-full bg-background font-base text-foreground">
      <header className="border-t-2 border-brand border-b border-border bg-card/90">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-400 px-400 py-400 sm:px-600">
          <div className="flex items-center gap-300">
            <div className="grid size-11 place-items-center rounded-2xl bg-brand text-brand-foreground">
              <Snowflake aria-hidden="true" className="icon-size-400" />
            </div>
            <div>
              <p className="text-200 font-semibold uppercase tracking-wider text-primary">
                Snowday / workday forecast
              </p>
              <p className="text-200 text-muted-foreground">
                A clearer call for today
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
            aria-pressed={isDark}
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-border bg-card text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {isDark ? (
              <Sun aria-hidden="true" className="icon-size-300" />
            ) : (
              <Moon aria-hidden="true" className="icon-size-300" />
            )}
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-400 py-700 sm:px-600 sm:py-800">
        <section className="mb-700 grid gap-300 md:grid-cols-[1fr_auto] md:items-end">
          <div>
            <p className="mb-200 flex items-center gap-200 text-200 font-semibold uppercase tracking-wider text-primary">
              <CloudSun aria-hidden="true" className="icon-size-200" />
              1 · LIVE CONDITIONS
            </p>
            <h1 className="max-w-3xl font-heading text-hero-800 leading-hero-800 sm:text-hero-900 sm:leading-hero-900">
              Should you work from home today?
            </h1>
            <p className="mt-300 max-w-2xl text-300 leading-300 text-muted-foreground">
              Balance nationwide NDW road-speed readings and the KNMI outlook
              with what needs you on-site.
            </p>
          </div>
          <div className="flex items-center gap-200 text-200 text-muted-foreground md:justify-end">
            <CalendarDays aria-hidden="true" className="icon-size-200" />
            <span>{new Date().toLocaleDateString(undefined, {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
            })}</span>
          </div>
        </section>

        <IngredientsStrip
          advice={pendingAdvice ?? advice}
          isLoading={isLoading}
          officeReason={officeReason}
          officeImportance={officeImportance}
          revealedSignalCount={revealedSignalCount}
        />

        <section aria-labelledby="today-form-heading" className="mb-600">
          <div className="mb-300 flex items-center gap-200">
            <span className="grid size-8 place-items-center rounded-full bg-brand/15 text-200 font-bold text-brand-foreground">
              2
            </span>
            <div>
              <p className="text-200 font-semibold uppercase tracking-wider text-primary">
                Tell me about today
              </p>
              <h2
                id="today-form-heading"
                className="font-heading text-hero-700 leading-hero-700"
              >
                Your plans, your call
              </h2>
            </div>
          </div>
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="space-y-500 rounded-3xl border border-border bg-card p-400 shadow-4 sm:p-600"
          >
            <div className="grid gap-500 lg:grid-cols-2">
              <fieldset className="grid content-start gap-200">
                <legend className="text-300 font-semibold">
                  Where do you work best today?
                </legend>
                <div className="grid grid-cols-3 gap-200">
                  {workPreferences.map(({ value, label, Icon }) => {
                    const selected = workPreference === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => {
                          setWorkPreference(value);
                          setAdvice(null);
                          setPendingAdvice(null);
                          setError(null);
                        }}
                        className={`grid min-h-20 place-items-center gap-100 rounded-2xl border px-200 py-300 text-200 font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${
                          selected
                            ? 'border-primary bg-accent text-primary'
                            : 'border-border bg-background text-foreground hover:bg-accent/60'
                        }`}
                      >
                        <Icon aria-hidden="true" className="icon-size-300" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="grid content-start gap-200">
                <legend className="text-300 font-semibold">
                  Why would you go in?
                </legend>
                <div className="grid grid-cols-2 gap-200 sm:grid-cols-3">
                  {officeReasons.map(({ value, label, Icon }) => {
                    const selected = officeReason === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => {
                          setOfficeReason(value);
                          setAdvice(null);
                          setPendingAdvice(null);
                          setError(null);
                        }}
                        className={`flex min-h-11 items-center gap-200 rounded-xl border px-300 py-200 text-left text-200 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${
                          selected
                            ? 'border-primary bg-accent text-primary'
                            : 'border-border bg-background text-foreground hover:bg-accent/60'
                        }`}
                      >
                        <Icon aria-hidden="true" className="icon-size-200 shrink-0" />
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="grid content-start gap-200">
                <legend className="text-300 font-semibold">
                  How far is the office?
                </legend>
                <div className="grid grid-cols-2 gap-200">
                  {commuteBands.map(({ value, label }) => {
                    const selected = commuteBand === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        disabled={isLoading}
                        aria-pressed={selected}
                        onClick={() => {
                          setCommuteBand(value);
                          setAdvice(null);
                          setPendingAdvice(null);
                          setError(null);
                        }}
                        className={`min-h-11 rounded-xl border px-300 py-200 text-200 font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60 ${
                          selected
                            ? 'border-primary bg-accent text-primary'
                            : 'border-border bg-background text-foreground hover:bg-accent/60'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset className="grid content-start gap-200">
                <legend className="flex w-full items-center justify-between gap-200 text-300 font-semibold">
                  <span>How important is being there?</span>
                  <span className="rounded-full bg-accent px-200 py-100 text-200 text-primary">
                    {officeImportance}/5
                  </span>
                </legend>
                <input
                  type="range"
                  min={1}
                  max={5}
                  step={1}
                  value={officeImportance}
                  disabled={isLoading}
                  aria-label="Office importance"
                  aria-valuetext={`${officeImportance} out of 5: ${importanceDescription(officeImportance)}`}
                  onChange={(event) => {
                    setOfficeImportance(Number(event.target.value));
                    setAdvice(null);
                    setPendingAdvice(null);
                    setError(null);
                  }}
                  className="h-8 w-full cursor-pointer accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                />
                <div className="flex justify-between text-200 text-muted-foreground">
                  <span>Not really</span>
                  <span>{importanceDescription(officeImportance)}</span>
                  <span>Must be there</span>
                </div>
              </fieldset>
            </div>

            <CommuteMapCard commuteBand={commuteBand} />

            <p className="rounded-xl bg-accent/70 px-300 py-200 text-200 leading-200 text-muted-foreground">
              Your choices stay on this page and are not saved. NDW&apos;s
              nationwide speed signal is not a personal route estimate. Only
              the distance band is used; no address is requested.
            </p>

            <button
              type="submit"
              disabled={isLoading}
              className="flex h-12 w-full items-center justify-center gap-200 rounded-xl bg-primary px-400 text-300 font-semibold text-primary-foreground shadow-4 transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-70"
            >
              {isLoading ? (
                <>
                  <RefreshCw aria-hidden="true" className="icon-size-200 animate-spin motion-reduce:animate-none" />
                  Reading live traffic and weather
                </>
              ) : (
                <>
                  <Sparkles aria-hidden="true" className="icon-size-200" />
                  CHECK MY DAY
                  <ArrowRight aria-hidden="true" className="icon-size-200" />
                </>
              )}
            </button>
          </form>
        </section>

        {error ? (
          <div
            role="alert"
            className="mb-400 rounded-2xl border border-destructive/30 bg-destructive/5 p-400 text-300 leading-300"
          >
            <p className="font-semibold text-destructive">
              We could not finish this check
            </p>
            <p className="mt-100 text-foreground">{error.message}</p>
          </div>
        ) : null}

        <section aria-labelledby="verdict-heading" className="mb-500">
          <div className="mb-300 flex items-center gap-200">
            <span className="grid size-8 place-items-center rounded-full bg-brand/15 text-200 font-bold text-brand-foreground">
              3
            </span>
            <h2
              id="verdict-heading"
              className="font-heading text-hero-700 leading-hero-700"
            >
              The verdict
            </h2>
          </div>
          {advice ? (
            <>
              <VerdictPanel advice={advice} />
              <TomorrowTeaser advice={advice} />
              <div className="mt-400">
                <AdviceDetails advice={advice} />
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center gap-300 rounded-2xl border border-dashed border-border bg-card/60 px-400 py-300">
              <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                <Sparkles aria-hidden="true" className="icon-size-300" />
              </div>
              <p className="max-w-3xl text-300 leading-300 text-muted-foreground">
                Your recommendation and Home-vs-Office match-up will appear
                here after you check your day.
              </p>
            </div>
          )}
        </section>

        <footer className="mt-700 flex flex-wrap items-center justify-between gap-200 border-t border-border pt-400 text-200 text-muted-foreground">
          <span>Decision support, not a safety alert or a substitute for your judgement.</span>
          <span>Traffic from NDW; national weather outlook from KNMI.</span>
        </footer>
      </div>
    </main>
  );
}

function VerdictPanel({ advice }: { advice: AdviceSuccess }) {
  const { score, recommendation, breakdown } = advice.decision;
  const isHome = recommendation === 'WORK_FROM_HOME';
  const isOffice = recommendation === 'GO_TO_OFFICE';
  const mood = isHome ? 'home' : isOffice ? 'office' : 'close';
  const title = isHome
    ? '🏠✨ HOME DAY'
    : isOffice
      ? '🏢✨ OFFICE DAY'
      : '🪙 COIN FLIP TERRITORY';
  const personality = isHome
    ? score >= 80
      ? 'Sofa Approved'
      : 'Home Advantage'
    : isOffice
      ? 100 - score >= 80
        ? 'Get Going!'
        : 'Office Advantage'
      : 'Honestly? Your call.';
  const trafficPoints =
    breakdown.find((factor) => factor.label === 'NDW low-speed signal')
      ?.points ?? 0;
  const commutePoints =
    breakdown.find((factor) => factor.label === 'Commute distance')?.points ??
    0;
  const weatherPoints =
    breakdown.find((factor) => factor.label === 'KNMI national weather')
      ?.points ?? 0;
  const summary = isHome
    ? `${weatherPoints >= 30 ? 'KNMI flags snow or ice, and ' : weatherPoints > 0 ? 'KNMI notes unsettled weather, and ' : ''}${trafficPoints >= 15 ? 'the nationwide low-speed signal is elevated. ' : 'the national speed signal is part of the picture. '}${commutePoints > 0 ? 'Your commute distance adds a homeward nudge. ' : ''}Your workday answers lean homeward.`
    : isOffice
      ? 'Your workday answers give the office the nudge today. Grab a coffee and go!'
      : `Home ${score}% and office ${100 - score}% — close enough that the final call is yours.`;
  const colorClass =
    mood === 'home'
      ? 'border-success/30 bg-success/10 text-success'
      : mood === 'office'
        ? 'border-office/30 bg-office/10 text-office'
        : 'border-warning/30 bg-warning/10 text-warning';
  const meterColor =
    mood === 'home'
      ? 'bg-success'
      : mood === 'office'
        ? 'bg-office'
        : 'bg-warning';

  return (
    <article
      aria-live="polite"
      className={`mb-500 overflow-hidden rounded-3xl border-2 p-500 shadow-4 transition-colors sm:p-700 ${colorClass}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-400">
        <div className="max-w-3xl">
          <p className="text-200 font-semibold uppercase tracking-wider opacity-80">
            Today&apos;s call
          </p>
          <h2 className="mt-200 font-heading text-hero-800 leading-hero-800 sm:text-hero-900 sm:leading-hero-900">
            {title}
          </h2>
          <p className="mt-100 text-300 font-semibold">{personality}</p>
          <p className="mt-200 text-300 leading-300 text-foreground">
            {summary}
          </p>
        </div>
        {mood === 'close' ? (
          <div className="flex gap-300 rounded-2xl bg-background/70 p-300">
            <Score label="Home" value={score} />
            <div className="w-px bg-border" />
            <Score label="Office" value={100 - score} />
          </div>
        ) : (
          <div className="rounded-2xl bg-background/70 px-400 py-300 text-right">
            <p className="font-numeric text-hero-800 leading-hero-800 font-bold">
              {Math.round(isHome ? score : 100 - score)}
              <span className="text-500 font-semibold">%</span>
            </p>
            <p className="text-200 font-semibold">
              {isHome ? 'Home score' : 'Office score'}
            </p>
          </div>
        )}
      </div>

      <div className="mt-500">
        <p className="mb-200 text-200 font-semibold uppercase tracking-wider text-foreground/80">
          Today&apos;s match-up
        </p>
        <div className="grid gap-200" aria-label="Home versus office scores">
          <ScoreBar label="Home" value={score} tone={meterColor} />
          <ScoreBar
            label="Office"
            value={100 - score}
            tone={mood === 'close' ? 'bg-warning' : 'bg-office'}
          />
        </div>
      </div>

      <div className="mt-500 border-t border-current/15 pt-400">
        <p className="text-200 font-semibold uppercase tracking-wider text-foreground/80">
          Why? <span className="normal-case font-normal">(points toward each choice)</span>
        </p>
        <div className="mt-200 flex flex-wrap gap-200">
          {breakdown
            .filter((factor) => factor.label !== 'Starting balance' && factor.points !== 0)
            .map((factor) => {
              const isHomeFactor = factor.points > 0;
              const Icon =
                factor.label === 'NDW low-speed signal'
                  ? Car
                  : factor.label === 'Commute distance'
                    ? MapPin
                    : factor.label === 'Need to be on-site'
                      ? Handshake
                      : factor.label === 'Working from home'
                        ? House
                        : CloudSun;
              const label =
                factor.label === 'NDW low-speed signal'
                  ? 'Traffic'
                  : factor.label === 'Commute distance'
                    ? 'Distance'
                    : factor.label === 'Need to be on-site'
                      ? 'Office need'
                      : factor.label === 'Working from home'
                        ? 'Work preference'
                        : 'Weather';
              return (
                <span
                  key={factor.label}
                  className={`inline-flex items-center gap-100 rounded-full px-300 py-200 text-200 font-semibold ${
                    isHomeFactor
                      ? 'bg-success/10 text-success'
                      : 'bg-office/10 text-office'
                  }`}
                  title={factor.detail}
                >
                  <Icon aria-hidden="true" className="icon-size-200" />
                  {label} {isHomeFactor ? '+' : '−'}
                  {Math.abs(factor.points)} {isHomeFactor ? 'Home' : 'Office'}
                </span>
              );
            })}
        </div>
      </div>
    </article>
  );
}

function ScoreBar({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: string;
}) {
  return (
    <div className="grid grid-cols-[4.5rem_1fr_3rem] items-center gap-200 text-200 font-medium">
      <span>{label}</span>
      <div className="h-3 overflow-hidden rounded-full bg-background/80">
        <div
          className={`h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none ${tone}`}
          style={{ width: `${value}%` }}
        />
      </div>
      <span className="text-right font-numeric">{value}%</span>
    </div>
  );
}

function Score({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-20 text-center">
      <p className="font-numeric text-600 leading-600 font-bold text-foreground">
        {Math.round(value)}%
      </p>
      <p className="text-200 font-medium text-muted-foreground">{label}</p>
    </div>
  );
}

function TomorrowTeaser({ advice }: { advice: AdviceSuccess }) {
  const message = advice.weather
    ? 'The KNMI source gives us a combined national bulletin, not a reliable separate today-versus-tomorrow comparison. We can’t confirm yet whether tomorrow will be better for the office.'
    : 'The KNMI forecast was unavailable for this check, so there is no verified tomorrow outlook to compare.';

  return (
    <article className="mb-500 flex items-start gap-300 rounded-2xl border border-brand/30 bg-brand/5 p-400">
      <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/15 text-brand-foreground">
        <CloudSun aria-hidden="true" className="icon-size-300" />
      </div>
      <div>
        <h3 className="font-heading text-500 leading-500">
          Tomorrow looking better?
        </h3>
        <p className="mt-100 text-200 leading-300 text-muted-foreground">
          {message} Check again tomorrow for fresh conditions.
        </p>
      </div>
    </article>
  );
}

function AdviceDetails({ advice }: { advice: AdviceSuccess }) {
  const { traffic, weather, weatherNotice, decision } = advice;
  const severityIcon = weather?.conditions.includes('Snow or ice') ? (
    <Snowflake aria-hidden="true" className="icon-size-300" />
  ) : weather?.conditions.includes('Rain') ? (
    <CloudRain aria-hidden="true" className="icon-size-300" />
  ) : weather?.conditions.includes('Sun') ? (
    <Sun aria-hidden="true" className="icon-size-300" />
  ) : weather?.conditions.includes('Cloud') ? (
    <Cloud aria-hidden="true" className="icon-size-300" />
  ) : (
    <CloudSun aria-hidden="true" className="icon-size-300" />
  );

  return (
    <div className="grid gap-400 xl:grid-cols-2">
      <article className="rounded-3xl border border-border bg-card p-400 shadow-2 sm:p-500">
        <div className="flex items-center gap-300">
          <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
            {severityIcon}
          </div>
          <div>
            <h3 className="font-heading text-500 leading-500">KNMI outlook</h3>
            <p className="text-200 text-muted-foreground">
              National bulletin for today and the next day
            </p>
          </div>
        </div>
        {weather ? (
          <>
            <div className="mt-400 flex flex-wrap gap-200">
              {weather.conditions.length ? (
                weather.conditions.map((condition) => (
                  <span
                    key={condition}
                    className="rounded-full bg-accent px-300 py-100 text-200 font-medium text-accent-foreground"
                  >
                    {condition}
                  </span>
                ))
              ) : (
                <span className="rounded-full bg-muted px-300 py-100 text-200 text-muted-foreground">
                  No listed weather signal
                </span>
              )}
            </div>
            <p className="mt-300 flex items-center gap-200 text-200 text-muted-foreground">
              <Thermometer aria-hidden="true" className="icon-size-200" />
              {weather.temperaturesC.length
                ? `Temperature mentions: ${weather.temperaturesC.map((value) => `${value}°C`).join(' / ')}`
                : 'No numeric temperature was stated in the bulletin'}
            </p>
            <div className="mt-300 max-h-56 overflow-auto rounded-xl bg-background p-300 text-200 leading-300 whitespace-pre-line text-foreground">
              {weather.bulletin}
            </div>
          </>
        ) : (
          <p className="mt-400 rounded-xl bg-muted p-300 text-200 leading-300 text-muted-foreground">
            {weatherNotice ??
              'The KNMI outlook is unavailable. The recommendation uses NDW traffic and your workday details only.'}
          </p>
        )}
        <a
          href="https://dataplatform.knmi.nl/dataset/short-term-weather-forecast-1-0"
          target="_blank"
          rel="noreferrer"
          className="mt-300 inline-flex items-center gap-100 text-200 font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          KNMI forecast source <ArrowRight aria-hidden="true" className="icon-size-100" />
        </a>
      </article>

      <article className="rounded-3xl border border-border bg-card p-400 shadow-2 sm:p-500">
        <div className="flex items-center gap-300">
          <div className="grid size-10 place-items-center rounded-xl bg-accent text-primary">
            <Gauge aria-hidden="true" className="icon-size-300" />
          </div>
          <div>
            <h3 className="font-heading text-500 leading-500">Why this score?</h3>
            <p className="text-200 text-muted-foreground">
              The inputs behind today&apos;s recommendation
            </p>
          </div>
        </div>
        <div className="mt-400 grid gap-300 sm:grid-cols-3">
          <Metric
            Icon={Activity}
            label="Monitored sites"
            value={traffic.measuredSites.toLocaleString()}
            detail={`${traffic.speedReadings.toLocaleString()} valid speed readings`}
          />
          <Metric
            Icon={Gauge}
            label="Sites below 30 km/h"
            value={`${traffic.lowSpeedPercent}%`}
            detail={`${traffic.lowSpeedSites.toLocaleString()} sites by average speed`}
          />
          <Metric
            Icon={Car}
            label="Average site speed"
            value={`${traffic.averageSpeedKph} km/h`}
            detail={`Latest ${new Date(traffic.latestMeasurementAt).toLocaleString(
              undefined,
              { weekday: 'short', hour: '2-digit', minute: '2-digit' },
            )} (${traffic.measurementAgeMinutes} min ago)`}
          />
        </div>
        {traffic.measurementAgeMinutes > 15 ? (
          <p
            role="status"
            className="mt-300 rounded-xl bg-warning/10 px-300 py-200 text-200 leading-300 text-foreground"
          >
            NDW readings are {traffic.measurementAgeMinutes} minutes old, so
            traffic is not included in the score.
          </p>
        ) : null}
        <div className="mt-400 divide-y divide-border border-t border-border">
          {decision.breakdown.map((factor) => (
            <div
              key={factor.label}
              className="flex items-start justify-between gap-300 py-300 first:pt-400 last:pb-0"
            >
              <div>
                <p className="text-300 font-medium">{factor.label}</p>
                <p className="mt-100 text-200 leading-200 text-muted-foreground">
                  {factor.detail}
                </p>
              </div>
              <span
                className={`shrink-0 rounded-lg px-200 py-100 text-200 font-semibold ${
                  factor.points > 0
                    ? 'bg-warning/10 text-warning'
                    : factor.points < 0
                      ? 'bg-success/10 text-success'
                      : 'bg-muted text-muted-foreground'
                }`}
              >
                {factor.points > 0 ? '+' : ''}
                {factor.points}
              </span>
            </div>
          ))}
        </div>
        <p className="mt-400 border-t border-border pt-300 text-200 leading-200 text-muted-foreground">
          This is a planning aid, not a safety assessment. The NDW low-speed
          signal is nationwide and not adjusted for road type or your route;
          KNMI weather is also nationwide.
        </p>
      </article>
    </div>
  );
}

function IngredientsStrip({
  advice,
  isLoading,
  officeReason,
  officeImportance,
  revealedSignalCount,
}: {
  advice: AdviceSuccess | null;
  isLoading: boolean;
  officeReason: OfficeReason | '';
  officeImportance: number;
  revealedSignalCount: number;
}) {
  const ready = (index: number) =>
    Boolean(advice && (!isLoading || revealedSignalCount >= index));
  const weather = ready(2) ? advice?.weather ?? null : null;
  const snowRisk = getSnowRisk(weather);
  const snowReady = ready(1);
  const weatherReady = ready(2);
  const trafficReady = ready(3);
  const officeReady = !isLoading || revealedSignalCount >= 4;
  const temperature = weather?.temperaturesC[0];
  const weatherCondition =
    weather?.conditions.find((condition) => condition !== 'Snow or ice') ??
    (snowRisk === 'high' ? 'Snow or ice' : 'Outlook ready');
  const traffic = trafficReady ? advice?.traffic : null;
  const trafficRisk = !traffic
    ? 'unknown'
    : traffic.measurementAgeMinutes > 15
      ? 'unknown'
      : traffic.lowSpeedPercent >= 30
        ? 'high'
        : traffic.lowSpeedPercent >= 15
          ? 'medium'
          : 'low';
  const officeNeed = getOfficeNeed(officeReason, officeImportance);
  const showOfficeNeed = officeReady && Boolean(officeReason);

  return (
    <section
      aria-label="Today's ingredients"
      className="mb-500 grid grid-cols-2 gap-200 xl:grid-cols-4"
    >
      <SignalCard
        kind="snow"
        title="Snow risk"
        value={
          !snowReady
            ? isLoading
              ? 'READING'
              : 'CHECK'
            : snowRisk === 'unknown'
              ? 'NO DATA'
              : `${snowRisk.toUpperCase()} · ${riskLabel(snowRisk)}`
        }
        detail={
          !snowReady
            ? 'KNMI winter signal'
            : snowRisk === 'unknown'
              ? 'KNMI unavailable'
              : snowRisk === 'high'
                ? 'Snow or ice mentioned in bulletin'
                : snowRisk === 'medium'
                  ? 'Unsettled weather mentioned'
                  : 'No snow or ice terms found'
        }
        tone={riskTone(snowRisk)}
        revealed={isLoading && revealedSignalCount === 1}
      />
      <SignalCard
        kind="weather"
        title="Weather"
        value={
          !weatherReady
            ? isLoading
              ? 'READING'
              : 'CHECK'
            : weather
              ? `${temperature === undefined ? '' : `${temperature}°C · `}${weatherCondition} · ${riskLabel(snowRisk)}`
              : 'NO DATA'
        }
        detail={
          weather
            ? 'KNMI national bulletin; not a local forecast'
            : advice?.weatherNotice ?? 'KNMI forecast on check'
        }
        tone={riskTone(snowRisk)}
        revealed={isLoading && revealedSignalCount === 2}
      />
      <SignalCard
        kind="traffic"
        title="Traffic"
        value={
          !trafficReady
            ? isLoading
              ? 'READING'
              : 'CHECK'
            : !traffic || trafficRisk === 'unknown'
              ? 'NO FRESH DATA'
              : `${Math.round(100 - traffic.lowSpeedPercent)}% above 30 km/h · ${riskLabel(trafficRisk)}`
        }
        detail={
          traffic
            ? `${traffic.measuredSites.toLocaleString()} NDW sites · ${traffic.measurementAgeMinutes} min old · nationwide`
            : 'Live NDW speeds'
        }
        tone={riskTone(trafficRisk)}
        revealed={isLoading && revealedSignalCount === 3}
      />
      <SignalCard
        kind="office"
        title="Office need"
        value={
          !officeReady
            ? 'READING'
            : showOfficeNeed
              ? officeNeed.value
              : 'YOUR CALL'
        }
        detail={
          !officeReady
            ? 'Weighing your plans'
            : showOfficeNeed
              ? officeNeed.detail
              : 'Choose why you might go in'
        }
        tone={showOfficeNeed ? officeNeed.tone : 'neutral'}
        revealed={isLoading && revealedSignalCount === 4}
      />
    </section>
  );
}

function getSnowRisk(
  weather: AdviceSuccess['weather'] | null,
): 'high' | 'medium' | 'low' | 'unknown' {
  if (!weather) return 'unknown';
  if (weather.conditions.includes('Snow or ice')) return 'high';
  if (
    weather.conditions.includes('Rain') ||
    weather.conditions.includes('Strong wind')
  ) {
    return 'medium';
  }
  return 'low';
}

function riskLabel(risk: 'high' | 'medium' | 'low' | 'unknown'): string {
  return {
    high: 'BAD',
    medium: 'CAUTION',
    low: 'GOOD',
    unknown: 'NO DATA',
  }[risk];
}

function riskTone(
  risk: 'high' | 'medium' | 'low' | 'unknown',
): 'bad' | 'caution' | 'good' | 'neutral' {
  if (risk === 'high') return 'bad';
  if (risk === 'medium') return 'caution';
  if (risk === 'low') return 'good';
  return 'neutral';
}

function CommuteMapCard({
  commuteBand,
}: {
  commuteBand: CommuteBand | '';
}) {
  const distanceLabel =
    commuteBands.find((band) => band.value === commuteBand)?.label ??
    'Choose a distance band';

  return (
    <article className="rounded-3xl border border-border bg-card p-400 shadow-2 sm:p-500">
      <div className="flex items-start justify-between gap-300">
        <div>
          <p className="text-200 font-semibold uppercase tracking-wider text-primary">
            Your commute
          </p>
          <h3 className="mt-100 font-heading text-500 leading-500">
            Home to office
          </h3>
        </div>
        <span className="rounded-full bg-accent px-300 py-100 text-200 font-semibold text-accent-foreground">
          {distanceLabel}
        </span>
      </div>
      <svg
        aria-hidden="true"
        viewBox="0 0 560 150"
        className="mt-300 h-32 w-full"
        preserveAspectRatio="xMidYMid meet"
      >
        <path
          d="M22 104C96 51 142 122 210 82s110-38 160 1 98 18 168-37"
          fill="none"
          stroke="currentColor"
          strokeWidth="30"
          strokeLinecap="round"
          className="text-muted"
        />
        <path
          d="M22 104C96 51 142 122 210 82s110-38 160 1 98 18 168-37"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray="9 10"
          strokeLinecap="round"
          className="text-brand"
        />
        <circle cx="22" cy="104" r="13" className="fill-success" />
        <circle cx="538" cy="46" r="13" className="fill-office" />
        <path
          d="m14 101 8-7 8 7v9h-6v-6h-4v6h-6z"
          className="fill-background"
        />
        <path
          d="M532 51V40l6-3 6 3v11m-9-5h2m4 0h2"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-background"
        />
        <Car
          x={270}
          y={58}
          width={28}
          height={28}
          className="fill-card text-primary"
        />
      </svg>
      <div className="flex items-center justify-between text-200 font-semibold">
        <span className="flex items-center gap-100">
          <MapPin aria-hidden="true" className="icon-size-200 text-success" />
          Home
        </span>
        <span className="flex items-center gap-100">
          Office
          <MapPin aria-hidden="true" className="icon-size-200 text-office" />
        </span>
      </div>
      <p className="mt-300 rounded-xl bg-accent/70 px-300 py-200 text-200 leading-200 text-muted-foreground">
        Illustrative commute, not a mapped route or travel-time estimate. Only
        your selected distance band affects the score; no address is requested.
      </p>
      <p className="mt-300 border-t border-border pt-300 text-200 leading-200 text-muted-foreground">
        Tomorrow&apos;s KNMI bulletin is not separated into a comparable daily
        score, and NDW is a current nationwide snapshot—not a departure-time
        forecast. Those scenarios aren&apos;t scored here.
      </p>
    </article>
  );
}

function getOfficeNeed(
  reason: OfficeReason | '',
  importance: number,
): {
  value: string;
  detail: string;
  tone: 'home' | 'office' | 'close' | 'neutral';
} {
  if (!reason) {
    return {
      value: 'YOUR CALL',
      detail: 'Choose why you might go in',
      tone: 'neutral',
    };
  }
  if (
    reason === 'meeting' ||
    reason === 'workshop' ||
    (reason === 'team-day' && importance >= 4)
  ) {
    return {
      value: 'HIGH',
      detail: 'A strong reason to be there',
      tone: 'office',
    };
  }
  if (reason === 'team-day' || importance === 3 || (reason === 'social' && importance >= 3)) {
    return { value: 'MEDIUM', detail: 'Some in-person value today', tone: 'close' };
  }
  return { value: 'LOW', detail: 'No must-be-there plan', tone: 'home' };
}

function importanceDescription(importance: number): string {
  return ['Not really', 'A little', 'Somewhat', 'Important', 'Must be there'][
    importance - 1
  ]!;
}

function Metric({
  Icon,
  label,
  value,
  detail,
}: {
  Icon: LucideIcon;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl bg-background p-300">
      <p className="flex items-center gap-200 text-200 text-muted-foreground">
        <Icon aria-hidden="true" className="icon-size-200 text-primary" />
        {label}
      </p>
      <p className="mt-200 font-numeric text-600 leading-600 font-semibold">
        {value}
      </p>
      <p className="mt-100 text-200 text-muted-foreground">{detail}</p>
    </div>
  );
}

function SignalCard({
  kind,
  title,
  value,
  detail,
  tone,
  revealed = false,
}: {
  kind: 'snow' | 'weather' | 'traffic' | 'office';
  title: string;
  value: string;
  detail: string;
  tone:
    | 'home'
    | 'office'
    | 'close'
    | 'good'
    | 'caution'
    | 'bad'
    | 'neutral';
  revealed?: boolean;
}) {
  const Icon = {
    snow: Snowflake,
    weather: CloudSun,
    traffic: Car,
    office: Building2,
  }[kind];
  const toneClass = {
    home: 'bg-success/10 text-success',
    office: 'bg-office/10 text-office',
    close: 'bg-warning/10 text-warning',
    good: 'bg-success/10 text-success',
    caution: 'bg-warning/10 text-warning',
    bad: 'bg-destructive/10 text-destructive',
    neutral: 'bg-accent text-primary',
  }[tone];
  const illustrationClass = {
    home: 'text-success',
    office: 'text-office',
    close: 'text-warning',
    good: 'text-success',
    caution: 'text-warning',
    bad: 'text-destructive',
    neutral: 'text-primary',
  }[tone];

  return (
    <article
      className={`relative min-h-28 overflow-hidden rounded-2xl border border-border bg-card p-300 shadow-2 transition-colors ${revealed ? 'signal-reveal' : ''}`}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 112 72"
        className={`pointer-events-none absolute -bottom-100 -right-100 h-14 w-20 opacity-25 ${illustrationClass}`}
      >
        {kind === 'snow' ? (
          <>
            <path d="M0 54 Q24 40 48 53 T112 50 V72 H0Z" fill="currentColor" opacity=".16" />
            <path d="M0 62 Q28 49 56 62 T112 58 V72 H0Z" fill="currentColor" opacity=".28" />
            <path d="M17 16v14m-6-10 12 7m0-7-12 7M79 12v13m-6-10 12 7m0-7-12 7" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
            <circle cx="49" cy="21" r="2" fill="currentColor" />
            <circle cx="94" cy="38" r="2" fill="currentColor" />
          </>
        ) : kind === 'weather' ? (
          <>
            <circle cx="79" cy="25" r="12" fill="currentColor" opacity=".4" />
            <path d="M20 50h59a12 12 0 0 0 0-24 19 19 0 0 0-36-2 14 14 0 0 0-23 11 8 8 0 0 0 0 15Z" fill="currentColor" opacity=".2" />
            <path d="M25 51h54a11 11 0 0 0 0-22 18 18 0 0 0-34-2 13 13 0 0 0-20 11 7 7 0 0 0 0 13Z" fill="currentColor" />
            <path d="M37 59h38" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" opacity=".5" />
          </>
        ) : kind === 'traffic' ? (
          <>
            <path d="M0 53h112" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2" opacity=".35" />
            <path d="M42 8 25 72m43-64 19 64" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" opacity=".45" />
            <path d="M56 17v12m0 9v12m0 9v8" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="3" opacity=".7" />
            <path d="M31 48h20l5 8v8H27v-8l4-8Zm35 1h16l5 7v8H62v-8l4-7Z" fill="currentColor" />
            <circle cx="35" cy="66" r="3" fill="currentColor" />
            <circle cx="47" cy="66" r="3" fill="currentColor" />
            <circle cx="69" cy="66" r="3" fill="currentColor" />
            <circle cx="80" cy="66" r="3" fill="currentColor" />
          </>
        ) : (
          <>
            <path d="M19 62V20l37-12 37 12v42" fill="currentColor" opacity=".16" />
            <path d="M26 62V25l30-10 30 10v37M17 62h78" fill="none" stroke="currentColor" strokeWidth="3" />
            <path d="M39 31h8v8h-8zm18 0h8v8h-8zm18 0h8v8h-8zM49 48h14v14H49z" fill="currentColor" />
          </>
        )}
      </svg>
      <div className="relative z-10">
        <p className="flex items-center gap-100 text-200 font-semibold text-muted-foreground">
          <Icon aria-hidden="true" className="icon-size-200" />
          {title}
        </p>
        <p className={`mt-200 w-fit rounded-full px-200 py-100 text-200 font-bold ${toneClass}`}>
          {value}
        </p>
        <p className="mt-100 max-w-56 text-200 leading-200 text-muted-foreground">
          {detail}
        </p>
      </div>
    </article>
  );
}

export default App;
