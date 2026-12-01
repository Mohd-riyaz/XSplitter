import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { getGroupByShareToken, recordShareView } from '@/lib/db';
import { ReportButton } from '@/components/report-button';
import { convertAmount, formatCurrency, type CurrencyCode } from '@/utils/currency';
import { shortAgo } from '@/lib/time';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { token } = await params;
  const group = await getGroupByShareToken(token).catch(() => null);
  if (!group) return { title: 'XSplitter — shared group' };
  const total = group.expenses.reduce((s, e) => s + convertAmount(e.amount, e.currency as CurrencyCode, group.baseCurrency), 0);
  return {
    title: `${group.name} — shared on XSplitter`,
    description: `${group.expenses.length} expenses · ${formatCurrency(total, group.baseCurrency)} total · read-only view`,
    openGraph: {
      title: `${group.name} — XSplitter`,
      description: `${group.expenses.length} expenses · ${formatCurrency(total, group.baseCurrency)} total`,
      images: [group.coverUrl ?? '/og-image.png'],
    },
  };
}

export default async function SharePage({ params }: Props) {
  const { token } = await params;
  const group = await getGroupByShareToken(token).catch(() => null);
  if (!group) notFound();
  // share-link analytics: one view row per page load
  void recordShareView(group._id, token, (await headers()).get('user-agent')).catch(() => {});

  const base = group.baseCurrency as CurrencyCode;
  const total = group.expenses.reduce((s, e) => s + convertAmount(e.amount, e.currency as CurrencyCode, base), 0);

  // net balances
  const net: Record<string, number> = {};
  for (const m of group.members) net[m.id] = 0;
  for (const e of group.expenses) {
    const amount = convertAmount(e.amount, e.currency as CurrencyCode, base);
    const parts = e.participants?.length ? e.participants : group.members.map((m) => m.id);
    const eff = e.excludePayer && e.paidBy ? parts.filter((id) => id !== e.paidBy) : parts;
    const each = amount / Math.max(1, eff.length);
    for (const pid of eff) if (net[pid] !== undefined) net[pid] -= each;
    if (e.paidBy && net[e.paidBy] !== undefined) net[e.paidBy] += amount;
  }
  for (const st of group.settlements ?? []) {
    const amt = convertAmount(st.amount, st.currency as CurrencyCode, base);
    if (net[st.from] !== undefined) net[st.from] += amt;
    if (net[st.to] !== undefined) net[st.to] -= amt;
  }
  const balances = group.members
    .map((m) => ({ m, v: net[m.id] ?? 0 }))
    .sort((a, b) => b.v - a.v);

  return (
    <div className="min-h-dvh">
      <main className="mx-auto max-w-lg px-5 pt-14 pb-16">
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Shared read-only view</p>
        <h1 className="mt-2 text-[32px] font-extrabold tracking-tight">{group.name}</h1>
        {group.description && <p className="mt-1 text-[15px] text-muted-foreground">{group.description}</p>}
        <p className="mt-1 text-sm font-medium text-muted-foreground">
          {formatCurrency(total, base)} across {group.expenses.length} expense{group.expenses.length === 1 ? '' : 's'} · {group.members.length} member{group.members.length === 1 ? '' : 's'}
        </p>

        <section className="card-ios mt-6 p-4">
          <h2 className="mb-2 px-1 text-[13px] font-bold uppercase tracking-wide text-muted-foreground">Balances</h2>
          <div className="space-y-1">
            {balances.map(({ m, v }) => (
              <div key={m.id} className="flex items-center justify-between rounded-2xl px-2 py-2">
                <span className="text-[15px] font-semibold">{m.name}</span>
                <span className={`text-[15px] font-bold tabular-nums ${v > 0.005 ? 'text-green-500' : v < -0.005 ? 'text-red-500' : 'text-muted-foreground'}`}>
                  {v >= 0 ? '+' : '−'}{formatCurrency(Math.abs(v), m.preferredCurrency as CurrencyCode)}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="card-ios mt-4 divide-y divide-foreground/[0.06] overflow-hidden">
          {group.expenses.map((e) => (
            <div key={e.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{e.description}</p>
                <p className="text-xs text-muted-foreground">
                  {e.category} · paid by {group.members.find((m) => m.id === e.paidBy)?.name ?? '—'} · {shortAgo(new Date(e.date))} ago
                </p>
              </div>
              <span className="text-[15px] font-bold tabular-nums">{formatCurrency(e.amount, e.currency as CurrencyCode)}</span>
            </div>
          ))}
          {group.expenses.length === 0 && <p className="px-4 py-6 text-center text-sm text-muted-foreground">No expenses yet.</p>}
        </section>

        {group.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={group.coverUrl} alt="" className="mt-6 h-36 w-full rounded-3xl object-cover ring-1 ring-foreground/10" />
        )}

        <Link
          href="/"
          className="mt-8 flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[16px] font-bold text-white shadow-ios-lg active:scale-95"
        >
          Split your own bills with XSplitter
        </Link>
        <div className="flex justify-center">
          <ReportButton token={token} />
        </div>
      </main>
    </div>
  );
}
