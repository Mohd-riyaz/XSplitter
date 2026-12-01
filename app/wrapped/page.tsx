'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ArrowLeft, Receipt, Users, HandCoins, Trophy, CalendarDays, Copy, LogIn, Sparkles, TrendingUp, Tag,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { Skeleton } from '@/components/liquid/skeleton';
import { IosIcon } from '@/components/liquid/ios-icon';
import { formatCurrency } from '@/utils/currency';
import type { CurrencyCode } from '@/utils/currency';
import { shortAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import { categoryMeta } from '@/components/expense-list';

interface Wrapped {
  year: number;
  groupCount: number;
  expenseCount: number;
  settlementCount: number;
  totalsByCurrency: Record<string, number>;
  topCategories: { category: string; total: number; count: number }[];
  topTags: { tag: string; total: number; count: number }[];
  biggestExpense: { description: string; amount: number; currency: string; group: string; date: string } | null;
  topGroup: { name: string; total: number; currency: string } | null;
  busiestMonth: { month: string; total: number } | null;
  perGroup: { name: string; total: number; currency: string; count: number }[];
}

export default function WrappedPage() {
  const router = useRouter();
  const yearNow = new Date().getUTCFullYear();
  const [year, setYear] = useState(yearNow);
  const [data, setData] = useState<Wrapped | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(true);

  const load = useCallback(async (y: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/wrapped?year=${y}`, { cache: 'no-store' });
      if (res.status === 401) { setSignedIn(false); return; }
      if (!res.ok) throw new Error('Failed');
      const j = await res.json();
      setData(j.wrapped ?? null);
      setSignedIn(true);
    } catch {
      toast.error('Could not load your Wrapped');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(() => load(year)); }, [year, load]);

  const copySummary = () => {
    if (!data) return;
    const lines = [
      `XSplitter Wrapped ${data.year}`,
      `${data.expenseCount} expenses across ${data.groupCount} group${data.groupCount === 1 ? '' : 's'}`,
      ...Object.entries(data.totalsByCurrency).map(([c, v]) => `Total: ${formatCurrency(v, c as CurrencyCode)}`),
      ...data.topCategories.slice(0, 3).map((c) => `• ${c.category}: ${formatCurrency(c.total, (Object.keys(data.totalsByCurrency)[0] ?? 'USD') as CurrencyCode)}`),
      data.biggestExpense ? `Biggest: ${data.biggestExpense.description} (${formatCurrency(data.biggestExpense.amount, data.biggestExpense.currency as CurrencyCode)})` : '',
    ].filter(Boolean);
    navigator.clipboard.writeText(lines.join('\n')).then(() => toast.success('Wrapped summary copied'));
  };

  const totalEntries = Object.entries(data?.totalsByCurrency ?? {});
  const mainCurrency = (totalEntries[0]?.[0] ?? 'USD') as CurrencyCode;

  return (
    <div className="min-h-dvh pb-16">
      <StatusBar />
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-6 sm:px-8">
        <button
          onClick={() => router.push('/groups')}
          className="flex items-center gap-0.5 text-[15px] font-medium text-primary active:scale-95"
        >
          <ArrowLeft className="h-5 w-5" strokeWidth={2.5} /> Groups
        </button>

        <div className="mt-3 flex items-end justify-between gap-3">
          <motion.h1
            key={year}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-[32px] leading-tight font-extrabold tracking-tight sm:text-4xl"
          >
            Your {year} Wrapped
          </motion.h1>
          <div className="flex shrink-0 gap-1.5">
            {[yearNow, yearNow - 1].map((y) => (
              <button
                key={y}
                onClick={() => setYear(y)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95',
                  year === y ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
                )}
              >
                {y}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-[15px] text-muted-foreground">Everything you split this year, in one place.</p>

        {!signedIn ? (
          <div className="card-ios mt-6 flex flex-col items-center gap-3 p-8 text-center">
            <IosIcon icon={Sparkles} gradient="from-gray-300 to-gray-500" size={56} />
            <p className="text-[15px] font-semibold">Sign in to see your Wrapped</p>
            <p className="text-sm text-muted-foreground">It covers every group in your account.</p>
            <button
              onClick={() => router.push('/login?next=/wrapped')}
              className="mt-1 flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white active:scale-95"
            >
              <LogIn className="h-4 w-4" /> Sign in
            </button>
          </div>
        ) : loading ? (
          <div className="mt-6 space-y-3">
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[92px]" />)}
            </div>
            <Skeleton className="h-40" />
            <Skeleton className="h-56" />
          </div>
        ) : !data || (data.expenseCount === 0 && data.groupCount === 0) ? (
          <div className="card-ios mt-6 flex flex-col items-center gap-2 p-8 text-center">
            <IosIcon icon={Receipt} gradient="from-gray-300 to-gray-500" size={56} />
            <p className="mt-2 text-[15px] font-semibold">Nothing split in {year} yet</p>
            <p className="text-sm text-muted-foreground">Add expenses to your groups and they&apos;ll show up here.</p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {/* hero tiles */}
            <div className="grid grid-cols-3 gap-2 sm:gap-3">
              <Tile icon={Receipt} gradient="from-blue-400 to-blue-600" label="Expenses" value={String(data.expenseCount)} />
              <Tile icon={Users} gradient="from-purple-400 to-fuchsia-600" label="Groups" value={String(data.groupCount)} />
              <Tile icon={HandCoins} gradient="from-green-400 to-emerald-600" label="Payments" value={String(data.settlementCount)} />
            </div>

            {/* totals per currency */}
            <div className="card-ios p-4">
              <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
                <TrendingUp className="h-4 w-4 text-primary" /> Total split in {year}
              </h3>
              <div className="space-y-1.5 px-1">
                {totalEntries.map(([c, v]) => (
                  <div key={c} className="flex items-center justify-between text-[15px]">
                    <span className="font-semibold text-muted-foreground">{c}</span>
                    <span className="font-extrabold tabular-nums">{formatCurrency(v, c as CurrencyCode)}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* top categories */}
            {data.topCategories.length > 0 && (
              <div className="card-ios p-4">
                <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
                  <Trophy className="h-4 w-4 text-primary" /> Top categories
                </h3>
                <div className="space-y-2">
                  {data.topCategories.map((c) => {
                    const meta = categoryMeta(c.category);
                    const max = data.topCategories[0].total || 1;
                    return (
                      <div key={c.category} className="flex items-center gap-2.5">
                        <meta.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="w-28 shrink-0 truncate text-[13px] font-semibold">{c.category}</span>
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-foreground/[0.07]">
                          <div
                            className="h-full rounded-full bg-primary/80"
                            style={{ width: `${Math.max(6, (c.total / max) * 100)}%` }}
                          />
                        </div>
                        <span className="w-24 shrink-0 text-right text-[12px] font-bold tabular-nums text-muted-foreground">
                          {formatCurrency(c.total, mainCurrency)} · {c.count}×
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* top tags */}
            {data.topTags && data.topTags.length > 0 && (
              <div className="card-ios p-4">
                <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
                  <Tag className="h-4 w-4 text-primary" /> Top tags
                </h3>
                <div className="flex flex-wrap gap-1.5 px-1">
                  {data.topTags.map((t) => (
                    <span key={t.tag} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold">
                      #{t.tag}
                      <span className="font-semibold tabular-nums text-muted-foreground">{t.count}×</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* biggest expense + busiest month */}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
              {data.biggestExpense && (
                <div className="card-ios p-4">
                  <h3 className="mb-1.5 flex items-center gap-2 px-1 text-[13px] font-bold text-muted-foreground">
                    <Receipt className="h-3.5 w-3.5 text-primary" /> Biggest expense
                  </h3>
                  <p className="truncate px-1 text-[15px] font-extrabold tabular-nums">
                    {formatCurrency(data.biggestExpense.amount, data.biggestExpense.currency as CurrencyCode)}
                  </p>
                  <p className="truncate px-1 text-[12px] text-muted-foreground">
                    {data.biggestExpense.description} · {data.biggestExpense.group} · {shortAgo(new Date(data.biggestExpense.date))} ago
                  </p>
                </div>
              )}
              {data.busiestMonth && (
                <div className="card-ios p-4">
                  <h3 className="mb-1.5 flex items-center gap-2 px-1 text-[13px] font-bold text-muted-foreground">
                    <CalendarDays className="h-3.5 w-3.5 text-primary" /> Busiest month
                  </h3>
                  <p className="px-1 text-[15px] font-extrabold">{data.busiestMonth.month}</p>
                  <p className="px-1 text-[12px] tabular-nums text-muted-foreground">
                    ≈ {formatCurrency(data.busiestMonth.total, mainCurrency)}
                  </p>
                </div>
              )}
            </div>

            {/* per group */}
            {data.perGroup.length > 0 && (
              <div className="card-ios p-4">
                <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
                  <Users className="h-4 w-4 text-primary" /> By group
                </h3>
                <div className="space-y-1">
                  {data.perGroup.map((g) => (
                    <div key={g.name} className="flex items-center gap-3 rounded-2xl px-2 py-2">
                      <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{g.name}</span>
                      <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{g.count} exp</span>
                      <span className="shrink-0 text-[14px] font-bold tabular-nums">
                        {formatCurrency(g.total, g.currency as CurrencyCode)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              onClick={copySummary}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[16px] font-bold text-white shadow-ios-lg active:scale-95"
            >
              <Copy className="h-4 w-4" /> Copy my Wrapped
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

function Tile({ icon, gradient, label, value }: { icon: typeof Receipt; gradient: string; label: string; value: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="card-ios p-3 active:scale-[0.97] sm:p-3.5"
    >
      <IosIcon icon={icon} gradient={gradient} size={26} className="mb-2 sm:mb-2.5" />
      <p className="truncate text-sm font-extrabold tracking-tight tabular-nums sm:text-lg">{value}</p>
      <p className="text-[10px] font-medium text-muted-foreground sm:text-[11px]">{label}</p>
    </motion.div>
  );
}
