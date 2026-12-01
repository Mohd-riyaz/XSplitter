'use client';

import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Area, AreaChart, Bar, BarChart, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid, Legend,
} from 'recharts';
import { format, eachMonthOfInterval, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ChartPie, TrendingUp, Users, Target, Loader2, X, Tag, Images } from 'lucide-react';
import { BottomSheet } from '@/components/liquid/bottom-sheet';
import type { Expense, Member, Settlement } from '@/types';
import type { CurrencyCode } from '@/utils/currency';
import { convertAmount, expenseInBase, formatCurrency } from '@/utils/currency';
import { expenseSharesAbsolute, expensePayersAbsolute } from '@/lib/split';
import { cn } from '@/lib/utils';
import { SegmentedControl } from '@/components/liquid/segmented-control';
import { Avatar } from '@/components/liquid/avatar';
import { ALL_CATEGORIES, categoryMeta } from './expense-list';

const CHART_COLORS = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2', '#FF375F', '#64D2FF', '#FFD60A'];

export function ExpenseAnalytics({
  expenses,
  groupMembers,
  baseCurrency,
  budgets = {},
  settlements = [],
  onSaveBudgets,
  viewerCurrency,
}: {
  expenses: Expense[];
  groupMembers: Member[];
  baseCurrency: CurrencyCode;
  settlements?: Settlement[];
  budgets?: Record<string, number>;
  onSaveBudgets?: (budgets: Record<string, number>) => Promise<void>;
  /** signed-in viewer's preferred currency — budgets/spend shown converted too */
  viewerCurrency?: CurrencyCode;
}) {
  const [viewer, setViewer] = useState<string | null>(null);
  const [range, setRange] = useState<'3m' | '6m' | '12m'>('6m');
  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState<Record<string, string>>({});
  const [savingBudgets, setSavingBudgets] = useState(false);

  const openBudgetSheet = () => {
    const draft: Record<string, string> = {};
    for (const [cat, v] of Object.entries(budgets)) draft[cat] = String(v);
    setBudgetDraft(draft);
    setBudgetSheetOpen(true);
  };

  const saveBudgets = async () => {
    if (!onSaveBudgets) return;
    setSavingBudgets(true);
    try {
      const next: Record<string, number> = {};
      for (const [cat, v] of Object.entries(budgetDraft)) {
        const n = parseFloat(v);
        if (n > 0) next[cat] = n;
      }
      await onSaveBudgets(next);
      setBudgetSheetOpen(false);
    } finally {
      setSavingBudgets(false);
    }
  };

  const counted = useMemo(() => expenses.filter((e) => e.status !== 'pending'), [expenses]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of counted) {
      const v = expenseInBase(e, baseCurrency);
      map.set(e.category, (map.get(e.category) ?? 0) + v);
    }
    return [...map.entries()]
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value);
  }, [counted, baseCurrency]);

  const byTag = useMemo(() => {
    const map = new Map<string, { total: number; count: number }>();
    for (const e of counted) {
      const v = expenseInBase(e, baseCurrency);
      for (const t of e.tags ?? []) {
        const cur = map.get(t) ?? { total: 0, count: 0 };
        cur.total += v;
        cur.count += 1;
        map.set(t, cur);
      }
    }
    return [...map.entries()]
      .map(([tag, v]) => ({ tag, total: Math.round(v.total * 100) / 100, count: v.count }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);
  }, [counted, baseCurrency]);

  const receipts = useMemo(() => counted.filter((e) => e.receiptUrl), [counted]);

  // categories shown in the budget editor: budgeted ∪ spent ∪ Total
  const editorCategories = useMemo(() => {
    const set = new Set<string>(Object.keys(budgets).filter((k) => k !== 'Total'));
    for (const c of byCategory) set.add(c.name);
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [budgets, byCategory]);
  const addableCategories = useMemo(
    () => ALL_CATEGORIES.filter((c) => !editorCategories.includes(c)),
    [editorCategories]
  );

  const monthly = useMemo(() => {
    const months = eachMonthOfInterval({
      start: startOfMonth(subMonths(new Date(), range === '3m' ? 2 : range === '6m' ? 5 : 11)),
      end: endOfMonth(new Date()),
    });
    return months.map((m) => {
      const total = counted
        .filter((e) => {
          const d = new Date(e.date);
          return d >= startOfMonth(m) && d <= endOfMonth(m);
        })
        .reduce((s, e) => s + expenseInBase(e, baseCurrency), 0);
      return { month: format(m, 'MMM'), total: Math.round(total * 100) / 100 };
    });
  }, [counted, baseCurrency, range]);

  const byPayer = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of counted) {
      const v = expenseInBase(e, baseCurrency);
      map.set(e.paidBy, (map.get(e.paidBy) ?? 0) + v);
    }
    return [...map.entries()]
      .map(([id, value]) => ({
        member: groupMembers.find((m) => m.id === id),
        value: Math.round(value * 100) / 100,
      }))
      .filter((x) => x.member)
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [counted, groupMembers, baseCurrency]);

  // net balance per member over time (cumulative, base currency)
  const balanceHistory = useMemo(() => {
    const memberIds = groupMembers.map((m) => m.id);
    const net: Record<string, number> = {};
    for (const m of groupMembers) net[m.id] = 0;
    const events: { date: string; apply: () => void }[] = [];
    for (const e of counted) {
      const amount = expenseInBase(e, baseCurrency);
      const shares = expenseSharesAbsolute({ ...e, amount }, memberIds);
      const payers = expensePayersAbsolute(e);
      events.push({
        date: e.date,
        apply: () => {
          for (const [pid, v] of Object.entries(shares)) {
            const vb = expenseInBase({ amount: v, currency: e.currency, fxRate: e.fxRate }, baseCurrency);
            if (net[pid] !== undefined) net[pid] -= vb;
          }
          for (const [pid, v] of Object.entries(payers)) {
            const pv = expenseInBase({ amount: v, currency: e.currency, fxRate: e.fxRate }, baseCurrency);
            if (net[pid] !== undefined) net[pid] += pv;
          }
        },
      });
    }
    for (const st of settlements) {
      const amt = convertAmount(st.amount, st.currency as CurrencyCode, baseCurrency);
      events.push({
        date: st.createdAt,
        apply: () => {
          if (net[st.from] !== undefined) net[st.from] += amt;
          if (net[st.to] !== undefined) net[st.to] -= amt;
        },
      });
    }
    events.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    if (events.length === 0) return [];
    // sample to at most ~24 points for readability
    const step = Math.max(1, Math.ceil(events.length / 24));
    const points: Record<string, string | number>[] = [];
    events.forEach((ev, i) => {
      ev.apply();
      if (i % step === 0 || i === events.length - 1) {
        points.push({
          date: format(new Date(ev.date), 'd MMM'),
          ...Object.fromEntries(groupMembers.slice(0, 6).map((m) => [m.name, Math.round((net[m.id] ?? 0) * 100) / 100])),
        });
      }
    });
    return points;
  }, [counted, settlements, groupMembers, baseCurrency]);

  if (expenses.length === 0) {
    return (
      <div className="card-ios flex flex-col items-center px-6 py-16 text-center">
        <ChartPie className="h-10 w-10 text-primary" />
        <p className="mt-3 text-[15px] font-semibold">No analytics yet</p>
        <p className="text-sm text-muted-foreground">Add some expenses and the charts will come alive.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {balanceHistory.length > 1 && (
        <div className="card-ios p-5">
          <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
            <TrendingUp className="h-4 w-4 text-primary" /> Balance over time
          </h3>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={balanceHistory} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 10, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 12 }}
                  formatter={(value, name) => [formatCurrency(Number(value), baseCurrency), String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                {groupMembers.slice(0, 6).map((m, i) => (
                  <Line key={m.id} type="monotone" dataKey={m.name} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeWidth={2} dot={false} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
          <p className="mt-1 px-1 text-[11px] text-muted-foreground">+ means the group owes them · − means they owe the group</p>
        </div>
      )}
      <div className="card-ios p-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <h3 className="flex items-center gap-2 text-[15px] font-bold">
            <Target className="h-4 w-4 text-primary" /> Category budgets
          </h3>
          {onSaveBudgets && (
            <button
              onClick={openBudgetSheet}
              className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary active:scale-95"
            >
              {Object.keys(budgets).length > 0 ? 'Edit' : 'Set budgets'}
            </button>
          )}
        </div>
        {byCategory.length === 0 ? (
          <p className="px-2 py-3 text-sm text-muted-foreground">No spending yet.</p>
        ) : (
          <div className="space-y-2.5">
            {budgets['Total'] !== undefined && budgets['Total'] > 0 && (
              <TotalBudgetRow budgets={budgets} spent={byCategory.reduce((s, c) => s + c.value, 0)} baseCurrency={baseCurrency} />
            )}
            {byCategory.slice(0, 6).map((c) => {
              const budget = budgets[c.name] ?? 0;
              const pct = budget > 0 ? Math.min(100, (c.value / budget) * 100) : 0;
              const over = budget > 0 && c.value > budget;
              return (
                <div key={c.name} className="px-1">
                  <div className="flex items-baseline justify-between text-[13px]">
                    <span className="font-semibold">{c.name}</span>
                    <span className={cn('tabular-nums', over ? 'font-bold text-red-500' : 'text-muted-foreground')}>
                      {formatCurrency(c.value, baseCurrency)}
                      {budget > 0 && <> / {formatCurrency(budget, baseCurrency)}</>}
                      {viewerCurrency && viewerCurrency !== baseCurrency && (
                        <span className="ml-1 text-[10px] text-muted-foreground">
                          ≈ {formatCurrency(convertAmount(c.value, baseCurrency, viewerCurrency), viewerCurrency)}
                        </span>
                      )}
                    </span>
                  </div>
                  {budget > 0 && (
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]">
                      <div
                        className={cn('h-full rounded-full transition-all', over ? 'bg-red-500' : c.value / budget > 0.8 ? 'bg-amber-500' : 'bg-green-500')}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* top tags */}
      {byTag.length > 0 && (
        <div className="card-ios p-4">
          <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
            <Tag className="h-4 w-4 text-primary" /> Top tags
          </h3>
          <div className="flex flex-wrap gap-1.5 px-1">
            {byTag.map((t) => (
              <span key={t.tag} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold">
                #{t.tag}
                <span className="font-semibold tabular-nums text-muted-foreground">
                  {formatCurrency(t.total, baseCurrency)} · {t.count}×
                </span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* receipt gallery */}
      {receipts.length > 0 && (
        <div className="card-ios p-4">
          <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
            <Images className="h-4 w-4 text-primary" /> Receipts ({receipts.length})
          </h3>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {receipts.map((e) => (
              <button
                key={e.id}
                onClick={() => setViewer(e.receiptUrl!)}
                aria-label={`Receipt for ${e.description}`}
                title={`${e.description} — ${formatCurrency(e.amount, e.currency)}`}
                className="aspect-square overflow-hidden rounded-xl ring-1 ring-foreground/10 transition-transform active:scale-95"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={e.receiptUrl!} alt={e.description} className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* category donut */}
      <div className="card-ios p-5">
        <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
          <ChartPie className="h-4 w-4 text-primary" /> Spending by category
        </h3>
        <div className="flex flex-col items-center gap-4 sm:flex-row">
          <div className="h-44 w-44 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={byCategory}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="62%"
                  outerRadius="88%"
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {byCategory.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                                  contentStyle={{
                  borderRadius: 16, boxShadow: '0 8px 30px rgba(0,0,0,.18)',
                  background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))',
                  border: '1px solid hsl(var(--border))',
                }}
                  formatter={(value: unknown, name: unknown) => [formatCurrency(Number(value), baseCurrency), String(name)]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="w-full flex-1 space-y-1.5">
            {byCategory.map((c, i) => (
              <li key={c.name} className="flex items-center gap-2 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span className="flex-1 truncate font-medium">{c.name}</span>
                <span className="font-bold tabular-nums">{formatCurrency(c.value, baseCurrency)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* monthly trend */}
      <div className="card-ios p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-[15px] font-bold">
            <TrendingUp className="h-4 w-4 text-primary" /> Monthly trend
          </h3>
          <SegmentedControl
            options={['3m', '6m', '12m'] as const}
            value={range}
            onChange={setRange}
            labels={{ '3m': '3M', '6m': '6M', '12m': '1Y' }}
          />
        </div>
        <div className="h-48 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthly} margin={{ top: 4, right: 4, bottom: 0, left: -18 }}>
              <defs>
                <linearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#0A84FF" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#0A84FF" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 6" stroke="rgba(128,128,128,.18)" vertical={false} />
              <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'gray' }} dy={6} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'gray' }} />
              <Tooltip
                contentStyle={{
                  borderRadius: 16, boxShadow: '0 8px 30px rgba(0,0,0,.18)',
                  background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))',
                  border: '1px solid hsl(var(--border))',
                }}
                formatter={(value: unknown) => [formatCurrency(Number(value), baseCurrency), 'Spent']}
              />
              <Area type="monotone" dataKey="total" stroke="#0A84FF" strokeWidth={2.5} fill="url(#trend)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* top payers */}
      <div className="card-ios p-5">
        <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
          <Users className="h-4 w-4 text-primary" /> Who paid the most
        </h3>
        <div className="h-44 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byPayer} margin={{ top: 4, right: 4, bottom: 0, left: -18 }} layout="vertical">
              <CartesianGrid strokeDasharray="3 6" stroke="rgba(128,128,128,.18)" horizontal={false} />
              <XAxis type="number" hide />
              <YAxis
                type="category"
                dataKey="member"
                tickLine={false}
                axisLine={false}
                width={86}
                tick={{ fontSize: 12, fill: 'gray' }}
                tickFormatter={(_: unknown, i: number) => byPayer[i]?.member?.name?.split(' ')[0] ?? ''}
              />
              <Tooltip
                cursor={{ fill: 'rgba(128,128,128,.08)' }}
                contentStyle={{
                  borderRadius: 16, boxShadow: '0 8px 30px rgba(0,0,0,.18)',
                  background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))',
                  border: '1px solid hsl(var(--border))',
                }}
                formatter={(value: unknown, _n: unknown, p: { payload?: { member?: Member } }) => [
                  formatCurrency(Number(value), baseCurrency),
                  p?.payload?.member?.name ?? '',
                ]}
              />
              <Bar dataKey="value" radius={[0, 10, 10, 0]} maxBarSize={18}>
                {byPayer.map((_, i) => (
                  <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {byPayer.map((p, i) => (
            <span key={p.member!.id} className="flex items-center gap-1.5 rounded-full bg-foreground/[0.05] py-1 pr-3 pl-1 text-xs font-semibold">
              <Avatar name={p.member!.name} size={20} />
              {formatCurrency(p.value, baseCurrency)}
            </span>
          ))}
        </div>
      </div>
      <AnimatePresence>
        {viewer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setViewer(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          >
            <button
              aria-label="Close"
              className="absolute top-[calc(env(safe-area-inset-top)+1rem)] right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white active:scale-90"
            >
              <X className="h-5 w-5" />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewer}
              alt="Receipt full size"
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85dvh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <BottomSheet
        open={budgetSheetOpen}
        onOpenChange={setBudgetSheetOpen}
        title="Budgets"
        description={`In ${baseCurrency} — expenses in any currency are converted automatically`}
      >
        <div className="max-h-[55dvh] space-y-2.5 overflow-y-auto pt-2 pr-1">
          {/* total budget row */}
          <div className="flex items-center gap-3 rounded-2xl bg-foreground/[0.04] px-3 py-2.5">
            <span className="flex-1 truncate text-[15px] font-bold">Total</span>
            <span className="w-24 text-right text-xs font-semibold tabular-nums text-muted-foreground">
              {formatCurrency(byCategory.reduce((s2, c) => s2 + c.value, 0), baseCurrency)} spent
            </span>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              placeholder="∞"
              value={budgetDraft['Total'] ?? ''}
              onChange={(e) => setBudgetDraft((prev) => ({ ...prev, Total: e.target.value }))}
              className="w-24 rounded-xl border border-border bg-background px-3 py-2 text-right text-sm font-bold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
          </div>
          {editorCategories.map((cat) => {
            const meta = categoryMeta(cat);
            const spent = byCategory.find((c) => c.name === cat)?.value ?? 0;
            const b = parseFloat(budgetDraft[cat] ?? '') || 0;
            const over = b > 0 && spent > b;
            return (
              <div key={cat} className="flex items-center gap-3 rounded-2xl px-3 py-2.5">
                <meta.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">{cat}</span>
                <span className={cn('hidden w-20 text-right text-[11px] font-semibold tabular-nums sm:block', over ? 'text-red-500' : 'text-muted-foreground')}>
                  {formatCurrency(spent, baseCurrency)}{b > 0 ? ` / ${formatCurrency(b, baseCurrency)}` : ''}
                </span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="No budget"
                  value={budgetDraft[cat] ?? ''}
                  onChange={(e) => setBudgetDraft((prev) => ({ ...prev, [cat]: e.target.value }))}
                  className="w-24 rounded-xl border border-border bg-foreground/[0.04] px-3 py-2 text-right text-sm font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
                />
                {budgetDraft[cat] !== undefined && budgetDraft[cat] !== '' && (
                  <button
                    onClick={() => setBudgetDraft((prev) => { const n = { ...prev }; delete n[cat]; return n; })}
                    aria-label={`Remove ${cat} budget`}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-foreground/35 active:scale-90"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
          {addableCategories.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) setBudgetDraft((prev) => ({ ...prev, [e.target.value]: prev[e.target.value] ?? '' }));
              }}
              className="w-full rounded-2xl border border-dashed border-border bg-transparent px-4 py-3 text-sm font-semibold text-muted-foreground outline-none"
            >
              <option value="">+ Add a category budget…</option>
              {addableCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          <button
            onClick={saveBudgets}
            disabled={savingBudgets}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg active:scale-95 disabled:opacity-60"
          >
            {savingBudgets ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            Save budgets
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
function TotalBudgetRow({ budgets, spent, baseCurrency }: { budgets: Record<string, number>; spent: number; baseCurrency: CurrencyCode }) {
  const budget = budgets['Total'] ?? 0;
  const pct = budget > 0 ? Math.min(100, (spent / budget) * 100) : 0;
  const over = budget > 0 && spent > budget;
  return (
    <div className="rounded-2xl bg-foreground/[0.04] px-3 py-2.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <span className="font-bold">Total</span>
        <span className={cn('tabular-nums', over ? 'font-bold text-red-500' : 'text-muted-foreground')}>
          {formatCurrency(spent, baseCurrency)} / {formatCurrency(budget, baseCurrency)}
          {over && ' — over!'}
        </span>
      </div>
      <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]">
        <div
          className={cn('h-full rounded-full transition-all', over ? 'bg-red-500' : spent / budget > 0.8 ? 'bg-amber-500' : 'bg-primary')}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
