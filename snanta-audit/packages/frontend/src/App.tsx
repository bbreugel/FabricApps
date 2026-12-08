import {
  ArrowLeft,
  BarChart3,
  ClipboardList,
  Moon,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Star,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import {
  loadAuditSnapshot,
  type AuditItem,
  type AuditSnapshot,
} from './lib/audit-data';
import { useTheme } from './hooks/theme.context';

type Page = 'ledger' | 'list' | 'report' | 'detail';

const pages: { id: Exclude<Page, 'detail'>; label: string; icon: LucideIcon }[] =
  [
    { id: 'ledger', label: 'Ledger', icon: Snowflake },
    { id: 'list', label: 'The List', icon: ClipboardList },
    { id: 'report', label: 'Sleigh Report', icon: BarChart3 },
  ];

function verdictStyle(verdict: string) {
  switch (verdict.toLowerCase()) {
    case 'nice':
      return {
        label: 'Nice',
        icon: Star,
        className: 'border-nice text-nice',
      };
    case 'naughty':
      return {
        label: 'Naughty',
        icon: Snowflake,
        className: 'border-naughty text-naughty',
      };
    case 'thinice':
    case 'thin ice':
      return {
        label: 'On thin ice',
        icon: Snowflake,
        className: 'border-dark-amber text-dark-amber',
      };
    default:
      return {
        label: verdict,
        icon: ClipboardList,
        className: 'border-border text-muted-foreground',
      };
  }
}

function VerdictStamp({ item }: { item: AuditItem }) {
  const style = verdictStyle(item.verdict);
  const Icon = style.icon;

  return (
    <span
      className={`inline-flex -rotate-2 items-center gap-100 rounded-md border-2 bg-card px-200 py-100 text-200 font-bold uppercase tracking-wide ${style.className}`}
    >
      <Icon className="icon-size-200" aria-hidden="true" />
      {style.label} · {item.score}
    </span>
  );
}

function EmptyPanel({
  icon: Icon,
  title,
  message,
}: {
  icon: LucideIcon;
  title: string;
  message: string;
}) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-300 px-500 py-700 text-center">
      <span className="grid size-12 place-items-center rounded-full bg-muted text-muted-foreground">
        <Icon className="icon-size-300" aria-hidden="true" />
      </span>
      <div className="max-w-lg">
        <h3 className="font-heading text-400 font-semibold">{title}</h3>
        <p className="mt-100 text-300 leading-300 text-muted-foreground">
          {message}
        </p>
      </div>
    </div>
  );
}

function LoadingPanel() {
  return (
    <div className="grid gap-400 lg:grid-cols-3" role="status" aria-label="Loading audit data">
      {[0, 1, 2].map((item) => (
        <div
          key={item}
          className="min-h-48 animate-pulse rounded-2xl border border-border bg-card p-500"
        >
          <div className="h-4 w-2/5 rounded bg-muted" />
          <div className="mt-500 h-20 rounded-xl bg-muted" />
          <div className="mt-400 h-3 w-3/4 rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}

function DataState({
  snapshot,
  loading,
  error,
  onRetry,
}: {
  snapshot: AuditSnapshot | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) return <LoadingPanel />;
  if (error) {
    return (
      <div
        className="flex flex-col items-start gap-300 rounded-xl border border-naughty/40 bg-naughty/5 p-500"
        role="alert"
      >
        <p className="font-semibold">Santa couldn’t load the audit.</p>
        <p className="text-300 text-muted-foreground">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex h-9 items-center gap-200 rounded-lg bg-primary px-400 text-300 font-semibold text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <RefreshCw className="icon-size-200" aria-hidden="true" />
          Try again
        </button>
      </div>
    );
  }
  if (snapshot?.items.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-card">
        <EmptyPanel
          icon={ClipboardList}
          title="No audit items found"
          message="The audit database returned no items. Check that the collector notebook has completed a successful run."
        />
      </div>
    );
  }
  return null;
}

function ItemList({
  items,
  onOpen,
}: {
  items: AuditItem[];
  onOpen: (item: AuditItem) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyPanel
        icon={ClipboardList}
        title="Nothing matches these filters"
        message="Choose a different workspace or item type to see more of your audited items."
      />
    );
  }

  return (
    <div className="divide-y divide-border">
      {items.map((item) => {
        const reason =
          item.signals
            .filter((signal) => signal.verdict)
            .sort((a, b) => (a.penalty ?? 0) - (b.penalty ?? 0))[0]?.verdict ??
          'No outstanding signals were reported.';

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onOpen(item)}
            className="grid w-full gap-300 px-500 py-400 text-left transition-colors hover:bg-hover focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-ring md:grid-cols-[minmax(12rem,1.3fr)_minmax(9rem,1fr)_minmax(12rem,1.5fr)_auto] md:items-center"
          >
            <span className="min-w-0">
              <span className="block truncate font-semibold">{item.name}</span>
              <span className="mt-100 block text-200 text-muted-foreground">
                {item.type}
              </span>
            </span>
            <span className="min-w-0">
              <span className="block truncate text-300">{item.workspace}</span>
              <span className="mt-100 block text-200 text-muted-foreground">
                {item.owner ?? 'No owner recorded'}
              </span>
            </span>
            <span className="text-300 italic text-muted-foreground">{reason}</span>
            <span className="justify-self-start md:justify-self-end">
              <VerdictStamp item={item} />
            </span>
          </button>
        );
      })}
    </div>
  );
}

function PromiseSummary({ snapshot }: { snapshot: AuditSnapshot }) {
  const counts = snapshot.promises.reduce(
    (total, promise) => {
      const status = promise.status.toLowerCase();
      if (status === 'kept') total.kept += 1;
      else if (status === 'broken') total.broken += 1;
      else total.open += 1;
      return total;
    },
    { kept: 0, open: 0, broken: 0 }
  );

  if (snapshot.promises.length === 0) {
    return (
      <EmptyPanel
        icon={ClipboardList}
        title="No promises recorded"
        message="Your saved promises will appear here after promise creation has a server-side owner check."
      />
    );
  }

  return (
    <div className="mt-400 grid gap-300 text-300">
      <p><strong className="text-nice">{counts.kept}</strong> kept on time</p>
      <p><strong className="text-dark-amber">{counts.open}</strong> still open</p>
      <p><strong className="text-naughty">{counts.broken}</strong> broken</p>
    </div>
  );
}

function Ledger({
  snapshot,
  onOpen,
  onViewAll,
}: {
  snapshot: AuditSnapshot;
  onOpen: (item: AuditItem) => void;
  onViewAll: () => void;
}) {
  const items = snapshot.items;
  const average =
    items.length > 0
      ? Math.round(items.reduce((sum, item) => sum + item.score, 0) / items.length)
      : null;
  const nice = items.filter((item) => item.verdict.toLowerCase() === 'nice').length;
  const thinIce = items.filter((item) =>
    ['thinice', 'thin ice'].includes(item.verdict.toLowerCase())
  ).length;
  const naughty = items.filter((item) => item.verdict.toLowerCase() === 'naughty').length;
  const previewItems = items.slice(0, 5);

  return (
    <>
      <section className="grid gap-400 lg:grid-cols-3" aria-label="Tenant audit summary">
        <article className="rounded-2xl border border-border bg-card p-500 shadow-sm">
          <h2 className="font-heading text-400 font-semibold">Tenant items’ average</h2>
          <div className="mt-500 flex items-baseline gap-200">
            <span className="font-numeric text-hero-900 leading-hero-900 font-bold text-dark-amber">
              {average ?? '—'}
            </span>
            <span className="text-300 text-muted-foreground">out of 100</span>
          </div>
          <p className="mt-200 text-200 text-muted-foreground">
            Simple average across {items.length} distinct audited items.
          </p>
        </article>

        <article className="rounded-2xl border border-border bg-card p-500 shadow-sm">
          <h2 className="font-heading text-400 font-semibold">The count</h2>
          <div className="mt-500 grid gap-300">
            <p className="flex items-center gap-300 text-300">
              <Star className="icon-size-300 text-nice" aria-hidden="true" />
              <strong className="font-numeric text-hero-700 text-nice">{nice}</strong>
              on the Nice list
            </p>
            <p className="flex items-center gap-300 text-300">
              <Snowflake className="icon-size-300 text-dark-amber" aria-hidden="true" />
              <strong className="font-numeric text-hero-700 text-dark-amber">{thinIce}</strong>
              on thin ice
            </p>
            <p className="flex items-center gap-300 text-300">
              <Snowflake className="icon-size-300 text-naughty" aria-hidden="true" />
              <strong className="font-numeric text-hero-700 text-naughty">{naughty}</strong>
              getting coal
            </p>
          </div>
        </article>

        <article className="rounded-2xl border border-gold/40 bg-parchment p-500 shadow-sm">
          <div className="flex items-center gap-200">
            <ShieldCheck className="icon-size-300 text-dark-amber" aria-hidden="true" />
            <h2 className="font-heading text-400 font-semibold">Your promises</h2>
          </div>
          <PromiseSummary snapshot={snapshot} />
        </article>
      </section>

      <section className="mt-500 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-300 border-b border-border px-500 py-400">
          <div>
            <h2 className="font-heading text-500 font-semibold">Santa’s review list</h2>
            <p className="mt-100 text-200 text-muted-foreground">
              Showing {previewItems.length} of {items.length} audited items · lowest scores first
            </p>
          </div>
          <button
            type="button"
            onClick={onViewAll}
            className="inline-flex h-9 items-center rounded-full border border-dark-amber/40 px-400 text-200 font-semibold text-dark-amber transition-colors hover:bg-gold/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            See all {items.length} items
          </button>
        </div>
        <ItemList items={previewItems} onOpen={onOpen} />
      </section>
    </>
  );
}

function TheList({
  items,
  onOpen,
}: {
  items: AuditItem[];
  onOpen: (item: AuditItem) => void;
}) {
  const [itemType, setItemType] = useState('');
  const types = [...new Set(items.map((item) => item.type))].sort();
  const filtered = items.filter(
    (item) => !itemType || item.type === itemType
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-gold/40 bg-parchment shadow-sm">
      <div className="h-3 rounded-t-2xl bg-gold/40" aria-hidden="true" />
      <div className="border-b border-dark-amber/20 px-500 py-600 text-center">
        <h2 className="font-heading text-hero-800 leading-hero-800 font-bold">
          The List
        </h2>
        <p className="mt-100 text-300 text-muted-foreground">
          Tenant items · sorted from coal to gold star · {filtered.length} shown
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-300 border-b border-dark-amber/20 px-500 py-400">
        <label className="flex items-center gap-200 text-200 font-semibold">
          Item type
          <select
            value={itemType}
            onChange={(event) => setItemType(event.target.value)}
            className="h-9 rounded-lg border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            <option value="">All types</option>
            {types.map((name) => <option key={name}>{name}</option>)}
          </select>
        </label>
        <span className="ml-auto rounded-full border border-nice/50 px-300 py-200 text-200 font-semibold text-nice">
          {filtered.length} items
        </span>
      </div>
      <div className="hidden grid-cols-[minmax(12rem,1.3fr)_minmax(9rem,1fr)_minmax(12rem,1.5fr)_auto] gap-300 border-b border-dark-amber/30 px-500 py-300 text-200 font-bold uppercase tracking-wider text-night md:grid">
        <span>Item</span>
        <span>Workspace · owner</span>
        <span>Why Santa says so</span>
        <span className="text-right">Verdict</span>
      </div>
      <ItemList items={filtered} onOpen={onOpen} />
      <div className="border-t border-dark-amber/20 px-500 py-300 text-right font-display text-500 text-dark-amber">
        Signed, S. Claus, Chief Data Auditor
      </div>
    </section>
  );
}

function SleighReport({ snapshot }: { snapshot: AuditSnapshot }) {
  const workspaceScores = useMemo(() => {
    const groups = new Map<string, number[]>();
    for (const item of snapshot.items) {
      const scores = groups.get(item.workspace) ?? [];
      scores.push(item.score);
      groups.set(item.workspace, scores);
    }
    return [...groups.entries()]
      .map(([workspace, scores]) => ({
        workspace,
        score: Math.round(scores.reduce((sum, value) => sum + value, 0) / scores.length),
      }))
      .sort((a, b) => a.score - b.score);
  }, [snapshot.items]);

  return (
    <div className="grid gap-400 lg:grid-cols-3">
      <section className="grid items-center gap-400 overflow-hidden rounded-2xl border border-gold/40 bg-night p-500 text-white shadow-sm sm:grid-cols-[minmax(0,1fr)_minmax(16rem,0.9fr)] lg:col-span-3 lg:px-700 lg:py-600">
        <div className="relative z-10">
          <p className="text-200 font-semibold uppercase tracking-widest text-gold">
            A dispatch from the North Pole
          </p>
          <h2 className="mt-200 font-heading text-hero-700 leading-hero-700 font-bold">
            The Sleigh Report
          </h2>
          <p className="mt-200 max-w-xl text-300 leading-500 text-white/75">
            Santa’s latest flight over your Fabric tenant, with every audited
            item on the manifest.
          </p>
        </div>
        <img
          src="/santa-sleigh.svg"
          alt="Santa riding his sleigh across a snowy night, pulled by reindeer"
          className="mx-auto max-h-64 w-full object-contain"
        />
      </section>
      <section
        aria-label="Tenant workspace watchlist"
        className="rounded-2xl border border-border bg-card p-500 shadow-sm lg:col-span-2"
      >
        <h2 className="font-heading text-500 font-semibold">Tenant workspace watchlist</h2>
        {workspaceScores.length === 0 ? (
          <EmptyPanel
            icon={BarChart3}
            title="No workspace rankings yet"
            message="Workspace averages will appear when your audit items are available."
          />
        ) : (
          <div className="mt-500 grid gap-400">
            {workspaceScores.map(({ workspace, score }) => (
              <div key={workspace} className="grid grid-cols-[minmax(7rem,1fr)_3fr_2rem] items-center gap-300">
                <span className="truncate text-300">{workspace}</span>
                <span className="h-3 overflow-hidden rounded-full bg-muted">
                  <span
                    className={`block h-full rounded-full ${score < 50 ? 'bg-naughty' : score < 80 ? 'bg-thin-ice' : 'bg-nice'}`}
                    style={{ width: `${score}%` }}
                  />
                </span>
                <strong className="font-numeric text-300">{score}</strong>
              </div>
            ))}
          </div>
        )}
        <p className="mt-500 border-t border-border pt-300 text-200 text-muted-foreground">
          Workspace scores use all audited items. The 30-day trend is not yet
          available in the connected source.
        </p>
      </section>
      <section className="rounded-2xl bg-night p-500 text-white shadow-sm">
        <p className="text-200 font-semibold uppercase tracking-widest text-gold">
          Elf of the Month
        </p>
        <EmptyPanel
          icon={Snowflake}
          title="Not crowned yet"
          message="A private fix history is needed before Santa can fairly count an owner’s good deeds."
        />
      </section>
      <section className="rounded-2xl border border-gold/40 bg-parchment p-500 shadow-sm lg:col-span-3">
        <h2 className="font-heading text-500 font-semibold">Promises to Santa</h2>
        <PromiseSummary snapshot={snapshot} />
      </section>
    </div>
  );
}

function VerdictCard({
  item,
  snapshot,
  onBack,
}: {
  item: AuditItem;
  snapshot: AuditSnapshot;
  onBack: () => void;
}) {
  const steps = snapshot.fixSteps.filter((step) =>
    item.signals.some((signal) => signal.code === step.signalCode)
  );

  return (
    <section>
      <button
        type="button"
        onClick={onBack}
        className="mb-500 inline-flex items-center gap-200 rounded-lg px-300 py-200 text-300 font-semibold text-dark-amber hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        <ArrowLeft className="icon-size-200" aria-hidden="true" />
        Back to the List
      </button>
      <div className="flex flex-wrap items-start justify-between gap-400">
        <div>
          <p className="text-200 font-semibold uppercase tracking-widest text-muted-foreground">
            {item.type} · {item.workspace} · owner {item.owner ?? 'unassigned'}
          </p>
          <h2 className="mt-200 font-heading text-hero-900 leading-hero-900 font-bold">
            {item.name}
          </h2>
        </div>
        <VerdictStamp item={item} />
      </div>

      <div className="relative mt-700 grid gap-500 lg:grid-cols-2">
        <svg
          className="pointer-events-none absolute -top-8 hidden h-12 w-full lg:block"
          viewBox="0 0 1000 80"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M25 78 Q500 -42 975 78"
            fill="none"
            stroke="var(--color-thin-ice)"
            strokeWidth="8"
          />
        </svg>
        <article className="rounded-2xl border-t-4 border-night bg-card p-500 shadow-sm">
          <h3 className="font-heading text-500 font-semibold">The Evidence</h3>
          <p className="mt-100 text-200 text-muted-foreground">
            What the platform sees
          </p>
          {item.signals.length === 0 ? (
            <p className="mt-500 text-300">No outstanding signals were reported.</p>
          ) : (
            <ul className="mt-400 divide-y divide-border">
              {item.signals.map((signal, index) => (
                <li key={`${signal.code}-${index}`} className="flex items-start justify-between gap-300 py-300">
                  <div>
                    <p className="text-300">{signal.evidence ?? signal.code}</p>
                    {signal.code && (
                      <p className="mt-100 text-200 text-muted-foreground">
                        {signal.code}
                      </p>
                    )}
                  </div>
                  {signal.penalty !== null && (
                    <strong className="text-300 text-naughty">
                      {signal.penalty}
                    </strong>
                  )}
                </li>
              ))}
            </ul>
          )}
        </article>
        <article className="rounded-2xl border-t-4 border-naughty bg-card p-500 shadow-sm">
          <h3 className="font-heading text-500 font-semibold">The Verdict</h3>
          <p className="mt-100 text-200 text-muted-foreground">
            What it means for the business
          </p>
          <ul className="mt-400 grid gap-300">
            {item.signals.filter((signal) => signal.verdict).map((signal, index) => (
              <li key={`${signal.code}-${index}`} className="text-500 leading-600 font-semibold">
                {signal.verdict}
              </li>
            ))}
            {item.signals.every((signal) => !signal.verdict) && (
              <li className="text-500 leading-600 font-semibold">
                This item has no outstanding audit signals.
              </li>
            )}
          </ul>
          {item.riskByChristmas !== null && (
            <p className="mt-500 text-300 text-muted-foreground">
              Risk of staying on the Naughty list by Christmas:{' '}
              <strong className="text-naughty">{item.riskByChristmas}%</strong>
            </p>
          )}
        </article>
      </div>

      <div className="mt-600 grid gap-500 lg:grid-cols-2">
        <section>
          <h3 className="font-heading text-500 font-semibold">
            How to get back on the Nice list
          </h3>
          {steps.length === 0 ? (
            <p className="mt-300 text-300 text-muted-foreground">
              No fix steps are listed for this item’s signals yet.
            </p>
          ) : (
            <ol className="mt-300 list-decimal space-y-200 pl-500 text-300 leading-500">
              {steps.map((step) => (
                <li key={step.stepOrder}>{step.stepText}</li>
              ))}
            </ol>
          )}
        </section>
        <aside className="rounded-2xl border border-gold/40 bg-parchment p-500">
          <h3 className="font-display text-hero-700 leading-hero-700 text-night">
            Promise to Santa
          </h3>
          <p className="mt-200 text-300 font-semibold">Promise creation is paused</p>
          <p className="mt-100 text-300 leading-500 text-muted-foreground">
            The database must verify that the signed-in person owns this item
            before accepting a promise. The current Promise table has no
            server-side check for that relationship, so this app won’t submit
            writes that could be attached to another owner’s item.
          </p>
        </aside>
      </div>
    </section>
  );
}

function App() {
  const [page, setPage] = useState<Page>('ledger');
  const [selectedWorkspace, setSelectedWorkspace] = useState('');
  const [selectedItem, setSelectedItem] = useState<AuditItem | null>(null);
  const [snapshot, setSnapshot] = useState<AuditSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const { isDark, toggleTheme } = useTheme();
  const activePage = pages.find((item) => item.id === page) ?? pages[1];
  const allItems = snapshot?.items ?? [];
  const workspaces = [...new Set(allItems.map((item) => item.workspace))].sort();
  const visibleItems = selectedWorkspace
    ? allItems.filter((item) => item.workspace === selectedWorkspace)
    : allItems;
  const visibleItemIds = new Set(visibleItems.map((item) => item.id));
  const visibleSnapshot = snapshot
    ? {
        ...snapshot,
        items: visibleItems,
        promises: snapshot.promises.filter((promise) =>
          visibleItemIds.has(promise.auditedItemId)
        ),
      }
    : null;

  useEffect(() => {
    let active = true;
    loadAuditSnapshot()
      .then((result) => {
        if (active) setSnapshot(result);
      })
      .catch(() => {
        if (active) {
          setError(
            'Check that you are signed in and have access to the audit database, then try again.'
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reload]);

  const openItem = (item: AuditItem) => {
    setSelectedItem(item);
    setPage('detail');
  };
  const backToList = () => {
    setSelectedItem(null);
    setPage('list');
  };
  const retryLoad = () => {
    setLoading(true);
    setError(null);
    setReload((count) => count + 1);
  };
  const handleWorkspaceChange = (workspace: string) => {
    setSelectedWorkspace(workspace);
    if (selectedItem && workspace && selectedItem.workspace !== workspace) {
      setSelectedItem(null);
      setPage('list');
    }
  };

  const hasStatePanel =
    loading || !!error || snapshot?.items.length === 0;
  const statePanel = (
    <DataState
      snapshot={snapshot}
      loading={loading}
      error={error}
      onRetry={retryLoad}
    />
  );

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="relative overflow-hidden bg-night text-white">
        <div className="absolute inset-x-0 top-0 h-200 bg-naughty" aria-hidden="true" />
        <div className="absolute inset-x-0 top-200 h-100 bg-foreground/90" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-0 opacity-60" aria-hidden="true">
          <span className="absolute left-[8%] top-8 size-1 rounded-full bg-gold" />
          <span className="absolute left-[32%] top-14 size-1 rounded-full bg-white" />
          <span className="absolute left-[57%] top-7 size-1 rounded-full bg-white" />
          <span className="absolute right-[17%] top-12 size-1 rounded-full bg-gold" />
          <span className="absolute right-[5%] top-6 size-1 rounded-full bg-white" />
        </div>
        <div className="relative mx-auto max-w-7xl px-400 pb-700 pt-700 sm:px-600">
          <div className="flex flex-wrap items-center justify-between gap-500">
            <div className="flex items-center gap-300">
              <span className="grid size-10 place-items-center rounded-full border border-gold/50 text-gold">
                <Snowflake className="icon-size-300" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-display text-hero-700 leading-hero-700 text-gold">
                  Santa&apos;s Audit
                </h1>
                <p className="text-200 font-semibold tracking-widest text-gold">
                  FABRIC, AUDITED FROM THE NORTH POLE
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-200">
              <nav className="flex flex-wrap items-center gap-100" aria-label="Main navigation">
                {pages.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setPage(id)}
                    aria-current={page === id ? 'page' : undefined}
                    className={`inline-flex items-center gap-200 rounded-full px-400 py-300 text-200 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${page === id ? 'bg-thin-ice text-night' : 'text-white hover:bg-white/10'}`}
                  >
                    <Icon className="icon-size-200" aria-hidden="true" />
                    {label}
                  </button>
                ))}
              </nav>
              <span
                className={`rounded-full border px-300 py-200 text-200 font-semibold uppercase tracking-wider ${snapshot ? 'border-nice/70 text-gold' : 'border-gold/60 text-gold'}`}
              >
                {loading ? 'Checking source' : error ? 'Source unavailable' : 'Live audit'}
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="grid size-9 place-items-center rounded-full text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
              >
                {isDark ? (
                  <Sun className="icon-size-200" aria-hidden="true" />
                ) : (
                  <Moon className="icon-size-200" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
          <div className="mt-700 flex items-center justify-between gap-500">
            <div className="max-w-4xl">
              <p className="text-200 font-semibold uppercase tracking-widest text-gold">
                {page === 'detail' ? 'Verdict card' : activePage.label}
              </p>
              <h2 className="mt-200 font-heading text-hero-900 leading-hero-900 font-bold">
                {page === 'ledger' && (
                  <>
                    Santa checked twice.
                    <br />
                    <span className="text-thin-ice">Here’s the full tenant view.</span>
                  </>
                )}
                {page === 'list' && 'Every item gets its fair verdict.'}
                {page === 'report' && 'A clearer view from the sleigh.'}
                {page === 'detail' && (selectedItem?.name ?? 'Your verdict card')}
              </h2>
              <p className="mt-300 max-w-2xl text-300 leading-500 text-white/75">
                Fabric, audited from the North Pole — explained from the field.
                All signed-in users can see audited items across this tenant.
              </p>
            </div>
            {(page === 'ledger' || page === 'list') && (
              <img
                src="/santa-portrait.svg"
                alt="Santa Claus waving"
                className="hidden max-h-40 w-40 shrink-0 rounded-full border border-gold/40 bg-night/60 object-contain p-200 sm:block"
              />
            )}
          </div>
        </div>
        <div className="relative h-800 bg-naughty" aria-hidden="true">
          <div className="absolute inset-x-0 top-300 h-200 bg-foreground" />
          <div className="absolute left-1/2 top-0 flex h-800 -translate-x-1/2 items-center rounded-lg border-4 border-gold bg-night px-500 text-center text-200 font-bold tracking-widest text-gold shadow-lg">
            {snapshot ? `${visibleItems.length} ITEMS` : 'AUDIT'}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-400 py-600 sm:px-600">
        <div className="mb-500 flex flex-wrap items-center justify-between gap-300">
          <div>
            <p className="text-200 font-semibold uppercase tracking-widest text-dark-amber">
              {page === 'ledger' ? 'Santa’s ledger' : page === 'detail' ? 'Evidence to verdict' : activePage.label}
            </p>
            <h2 className="mt-100 font-heading text-hero-700 leading-hero-700 font-bold">
              {page === 'ledger'
                ? 'All tenant items, in plain language.'
                : page === 'detail'
                  ? 'The bridge between data and decisions.'
                  : activePage.label}
            </h2>
          </div>
          <label className="flex items-center gap-200 text-200 font-semibold">
            Workspace
            <select
              aria-label="Workspace"
              value={selectedWorkspace}
              onChange={(event) => handleWorkspaceChange(event.target.value)}
              className="h-9 max-w-64 rounded-lg border border-input bg-card px-300 text-300 text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <option value="">All workspaces</option>
              {workspaces.map((workspace) => (
                <option key={workspace} value={workspace}>{workspace}</option>
              ))}
            </select>
            <span className="size-2 rounded-full bg-nice" aria-hidden="true" />
          </label>
        </div>

        {hasStatePanel ? statePanel : page === 'detail' && selectedItem && visibleSnapshot ? (
            <VerdictCard item={selectedItem} snapshot={visibleSnapshot} onBack={backToList} />
          ) : page === 'ledger' && visibleSnapshot ? (
            <Ledger
              snapshot={visibleSnapshot}
              onOpen={openItem}
              onViewAll={() => setPage('list')}
            />
          ) : page === 'list' && visibleSnapshot ? (
            <TheList items={visibleSnapshot.items} onOpen={openItem} />
          ) : page === 'report' && visibleSnapshot ? (
            <SleighReport snapshot={visibleSnapshot} />
          ) : null}

        {snapshot && !loading && !error && (
          <footer className="mt-700 flex flex-wrap items-center justify-center gap-200 text-center text-200 text-muted-foreground">
            <span>Santa&apos;s Audit by Your Analytical Bridge</span>
            <span aria-hidden="true">·</span>
            <span>Explained from the field</span>
          </footer>
        )}
      </div>
    </main>
  );
}

export default App;
