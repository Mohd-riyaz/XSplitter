'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import { Pin, PinOff, Plus, Archive, ArchiveRestore, LogIn, HandCoins, Loader2 } from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { GroupIcon } from '@/components/group-icon';
import { GroupListSkeleton, Skeleton } from '@/components/liquid/skeleton';
import { getRecentGroupIds } from '@/lib/recent';
import { pushNetWidget } from '@/lib/widget';
import { ImportSplitwiseButton } from '@/components/import-splitwise';
import { SearchBar } from '@/components/liquid/search-bar';
import { Tour } from '@/components/tour';
import { useTranslations } from 'next-intl';
import { shortAgo } from '@/lib/time';
import { formatCompact } from '@/utils/currency';
import { cn } from '@/lib/utils';
import type { GroupSummary } from '@/types';

type Aggregates = {
  totalGroups: number;
  totalExpenses: number;
  totalVolume: Record<string, number>;
  monthlyByCurrency: Record<string, { month: string; total: number }[]>;
};

function SparkBars({ data, currency }: { data: { month: string; total: number }[]; currency: string }) {
  const max = Math.max(1, ...data.map((d) => d.total));
  const any = data.some((d) => d.total > 0);
  return (
    <div className="flex items-end gap-2">
      <div className="flex h-9 flex-1 items-end gap-1" role="img" aria-label={`Monthly spending in ${currency} for the last 6 months`}>
        {data.map((d) => (
          <div
            key={d.month}
            className={cn('flex-1 rounded-[4px] transition-all', any && d.total > 0 ? 'bg-primary/80' : 'bg-foreground/[0.07]')}
            style={{ height: any && d.total > 0 ? `${Math.max(10, (d.total / max) * 100)}%` : '10%' }}
            title={`${d.month}: ${d.total}`}
          >
            <span className="sr-only">{d.month} {d.total} {currency}</span>
          </div>
        ))}
      </div>
      <div className="flex w-14 shrink-0 flex-col justify-between self-stretch text-right text-[9px] font-semibold text-muted-foreground">
        <span>{data[data.length - 1]?.month}</span>
        <span>{data[0]?.month}</span>
      </div>
    </div>
  );
}

const PINS_KEY = 'xsplitter.pins';

function loadPins(): string[] {
  try { return JSON.parse(localStorage.getItem(PINS_KEY) || '[]'); } catch { return []; }
}

export default function GroupsPage() {
  const t = useTranslations('groups');
  const router = useRouter();
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [aggregates, setAggregates] = useState<Aggregates | null>(null);
  const [signedIn, setSignedIn] = useState(true);
  const [net, setNet] = useState<{ owe: number; owed: number; currency: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [pins, setPins] = useState<string[]>(() => (typeof window === 'undefined' ? [] : loadPins()));
  const [query, setQuery] = useState('');
  type CrossEntry = { counterparty: string; amount: number; currency: string; groups: { groupName: string; amount: number }[] };
  const [cross, setCross] = useState<CrossEntry[]>([]);
  const [crossBusy, setCrossBusy] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      // Anonymous visitors can only list groups they recently opened (share links).
      const ids = getRecentGroupIds();
      const qs = ids.length ? `?ids=${encodeURIComponent(ids.join(','))}` : '';
      const res = await fetch(`/api/groups${qs}`, { cache: 'no-store' });
      const data = await res.json();
      setGroups(data.groups ?? []);
      setAggregates(data.aggregates ?? null);
      setSignedIn(Boolean(data.signedIn));
      setNet(data.net ?? null);
      pushNetWidget(data.net ?? null, (v, c) => formatCompact(v, c as never));
      if (data.signedIn) {
        fetch('/api/settlements/cross-group', { cache: 'no-store' })
          .then((r) => (r.ok ? r.json() : null))
          .then((d) => { if (d) setCross((d.entries ?? []).filter((e: CrossEntry) => e.amount > 0.005)); })
          .catch(() => {});
      }
    } catch {
      toast.error('Could not load your groups');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void fetchGroups());
  }, [fetchGroups]);

  const settleEverywhere = async () => {
    setCrossBusy(true);
    try {
      const res = await fetch('/api/settlements/cross-group', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'failed');
      toast.success(data.count > 0 ? `Settled in ${data.groups.length} group${data.groups.length === 1 ? '' : 's'}` : 'Nothing to settle');
      void fetchGroups();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not settle');
    } finally {
      setCrossBusy(false);
    }
  };

  const togglePin = (id: string) => {
    setPins((prev) => {
      const next = prev.includes(id) ? prev.filter((p) => p !== id) : [id, ...prev];
      localStorage.setItem(PINS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const setArchived = async (g: GroupSummary, archived: boolean) => {
    const res = await fetch(`/api/groups/${g._id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived }),
    });
    if (res.ok) {
      toast.success(archived ? 'Group archived' : 'Group restored');
      void fetchGroups();
    } else {
      toast.error('Could not update the group');
    }
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return groups;
    return groups.filter((g) =>
      g.name.toLowerCase().includes(q) ||
      (g.description ?? '').toLowerCase().includes(q) ||
      (g.memberNames ?? []).some((n) => n.toLowerCase().includes(q))
    );
  }, [groups, query]);

  const { active, archived } = useMemo(() => {
    const sorted = [...visible].sort((a, b) => {
      const pa = pins.includes(a._id) ? 0 : 1;
      const pb = pins.includes(b._id) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return new Date(b.latestActivityAt).getTime() - new Date(a.latestActivityAt).getTime();
    });
    return {
      active: sorted.filter((g) => !g.archived),
      archived: sorted.filter((g) => g.archived),
    };
  }, [visible, pins]);

  const renderRow = (g: GroupSummary, isArchived: boolean) => (
    <div key={g._id} className="group flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5 transition-colors hover:bg-foreground/[0.03]">
      <button
        onClick={() => router.push(`/groups/${g._id}`)}
        className="flex min-w-0 flex-1 items-center gap-2.5 text-left active:opacity-60"
      >
        {g.coverUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={g.coverUrl} alt="" className="h-[34px] w-[34px] shrink-0 rounded-2xl object-cover ring-1 ring-foreground/10" />
        ) : (
          <GroupIcon icon={g.icon} size={34} />
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold tracking-tight">{g.name}</p>
          <p className="truncate text-[11px] text-muted-foreground tabular-nums">
            {g.memberCount} member{g.memberCount === 1 ? '' : 's'} · {g.expenseCount} expense{g.expenseCount === 1 ? '' : 's'} · {shortAgo(new Date(g.latestActivityAt))} ago
          </p>
        </div>
        <span className="shrink-0 text-[13px] font-bold tabular-nums text-foreground/80">
          {formatCompact(g.totalSpent, g.baseCurrency)}
        </span>
      </button>
      <button
        onClick={() => togglePin(g._id)}
        aria-label={pins.includes(g._id) ? 'Unpin group' : 'Pin group'}
        className={cn(
          'flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-all active:scale-90',
          pins.includes(g._id) ? 'text-primary' : 'text-foreground/25 hover:text-foreground/60'
        )}
      >
        {pins.includes(g._id) ? <Pin className="h-3.5 w-3.5 fill-current" /> : <PinOff className="h-3.5 w-3.5" />}
      </button>
      <button
        onClick={() => void setArchived(g, !isArchived)}
        aria-label={isArchived ? 'Restore group' : 'Archive group'}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/25 transition-all hover:text-foreground/70 active:scale-90"
      >
        {isArchived ? <ArchiveRestore className="h-3.5 w-3.5" /> : <Archive className="h-3.5 w-3.5" />}
      </button>
    </div>
  );

  const sparkEntry = aggregates ? Object.entries(aggregates.monthlyByCurrency)[0] : null;

  return (
    <div className="min-h-dvh pb-8">
      <StatusBar />
      <Navbar />

      <main className="mx-auto max-w-lg px-4 pt-[calc(env(safe-area-inset-top)+7.75rem)] sm:px-5 sm:pt-32">
        {/* header — one compact row */}
        <div className="flex items-end justify-between gap-3">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="flex items-baseline gap-2 text-[28px] font-extrabold tracking-tight sm:text-4xl"
          >
            {t('title')}
            {!loading && groups.length > 0 && (
              <span className="rounded-full bg-foreground/[0.07] px-2 py-0.5 text-[13px] font-bold text-muted-foreground tabular-nums">
                {groups.length}
              </span>
            )}
          </motion.h1>
          <p className="hidden pb-1 text-[13px] text-muted-foreground sm:block">{t('subtitle')}</p>
        </div>

        {/* CTA row — one line on phones */}
        <div className="mt-3.5 flex gap-2">
          <button
            onClick={() => router.push('/create-group')}
            className="flex h-11 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-bold text-white shadow-ios-lg transition-transform active:scale-95"
          >
            <Plus className="h-5 w-5" strokeWidth={2.75} />
            {t('newGroup')}
          </button>
          <ImportSplitwiseButton
            label="Import"
            className="h-11 shrink-0 rounded-full! px-4 text-[13px]"
          />
        </div>
        <a href="/sample-splitwise.csv" download className="mt-1.5 block text-right text-[11px] font-bold text-primary active:scale-95">
          No file? Try a sample CSV
        </a>

        {/* global search across groups (title, description, member) */}
        {groups.length > 0 && (
          <div className="mt-3">
            <SearchBar value={query} onChange={setQuery} placeholder={t('searchPlaceholder')} />
          </div>
        )}

        {/* cross-group settle card */}
        {signedIn && cross.length > 0 && (
          <div className="card-ios mt-3 rounded-2xl! p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  <HandCoins className="h-3.5 w-3.5 text-primary" /> {t('crossGroupOwes')}
                </p>
                <div className="mt-1 space-y-0.5">
                  {cross.slice(0, 3).map((c, i) => (
                    <p key={i} className="truncate text-[13px] font-semibold">
                      {c.counterparty} <span className="tabular-nums text-red-500">{formatCompact(c.amount, c.currency as never)}</span>
                      <span className="text-[11px] font-medium text-muted-foreground"> · {t('acrossGroups', { n: c.groups.length })}</span>
                    </p>
                  ))}
                </div>
              </div>
              <button
                onClick={() => void settleEverywhere()}
                disabled={crossBusy}
                className="flex shrink-0 items-center gap-1.5 rounded-full bg-green-500/15 px-3.5 py-2 text-xs font-bold text-green-600 active:scale-95 disabled:opacity-60 dark:text-green-400"
              >
                {crossBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <HandCoins className="h-3.5 w-3.5" />}
                {t('settleEverywhere')}
              </button>
            </div>
          </div>
        )}

        {/* stats — one dense card */}
        {aggregates && aggregates.totalGroups > 0 && (
          <div className="card-ios mt-3 grid grid-cols-3 divide-x divide-foreground/[0.06] rounded-2xl! px-1 py-2.5">
            <div className="px-2.5 text-center">
              <p className="text-[15px] font-extrabold tabular-nums">{aggregates.totalGroups}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('groups')}</p>
            </div>
            <div className="px-2.5 text-center">
              <p className="text-[15px] font-extrabold tabular-nums">{aggregates.totalExpenses}</p>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('expenses')}</p>
            </div>
            <div className="px-2.5 text-center">
              <div className="space-y-px">
                {Object.entries(aggregates.totalVolume).slice(0, 2).map(([cur, v]) => (
                  <p key={cur} className="truncate text-[12px] font-extrabold tabular-nums">{formatCompact(v, cur as never)}</p>
                ))}
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{t('volume')}</p>
            </div>
          </div>
        )}

        {/* net owe/owed — slim strip */}
        {net && signedIn && (net.owe > 0.005 || net.owed > 0.005) && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <div className="card-ios flex items-center justify-between rounded-2xl! px-3 py-2">
              <span className="text-[11px] font-semibold text-muted-foreground">You owe</span>
              <span className="text-[14px] font-extrabold tabular-nums text-red-500">{formatCompact(net.owe, net.currency as never)}</span>
            </div>
            <div className="card-ios flex items-center justify-between rounded-2xl! px-3 py-2">
              <span className="text-[11px] font-semibold text-muted-foreground">Owed to you</span>
              <span className="text-[14px] font-extrabold tabular-nums text-green-500">{formatCompact(net.owed, net.currency as never)}</span>
            </div>
          </div>
        )}

        {/* sparkline — slim */}
        {sparkEntry && (
          <div className="card-ios mt-2 rounded-2xl! px-3.5 py-3">
            <div className="mb-1.5 flex items-baseline justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">Last 6 months</p>
              <p className="text-[11px] font-bold tabular-nums text-muted-foreground">{sparkEntry[0]}</p>
            </div>
            <SparkBars data={sparkEntry[1]} currency={sparkEntry[0]} />
          </div>
        )}

        {loading ? (
          <div className="mt-4 space-y-2">
            <Skeleton className="h-8 w-full rounded-2xl!" />
            <GroupListSkeleton />
          </div>
        ) : groups.length === 0 ? (
          <div className="card-ios mt-4 rounded-3xl! p-6 text-center">
            <div className="flex justify-center"><GroupIcon icon="other" size={48} /></div>
            <p className="mt-3 text-[16px] font-bold">{signedIn ? 'No groups yet' : 'Sign in to see your groups'}</p>
            <p className="mx-auto mt-1 max-w-[240px] text-[13px] text-muted-foreground">
              {signedIn
                ? 'Create your first group and invite people with a link.'
                : 'Groups you opened via a share link appear here on this device.'}
            </p>
            {!signedIn && (
              <button
                onClick={() => router.push('/login?next=/groups')}
                className="mx-auto mt-4 flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-[14px] font-bold text-white shadow-ios active:scale-95"
              >
                <LogIn className="h-4 w-4" /> Sign in
              </button>
            )}
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <section className="mt-4">
                <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Active</p>
                <div className="card-ios divide-y divide-foreground/[0.06] overflow-hidden rounded-3xl!">
                  {active.map((g) => renderRow(g, false))}
                </div>
              </section>
            )}
            {archived.length > 0 && (
              <section className="mt-4">
                <p className="mb-1.5 px-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Archived</p>
                <div className="card-ios divide-y divide-foreground/[0.06] overflow-hidden rounded-3xl! opacity-70">
                  {archived.map((g) => renderRow(g, true))}
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <Tour pageKey="groups" />
    </div>
  );
}
