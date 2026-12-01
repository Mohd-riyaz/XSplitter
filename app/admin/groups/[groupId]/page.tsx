'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import {
  ChevronLeft, Users2, Receipt, HandCoins, Archive, Loader2, Coins,
} from 'lucide-react';
import { Avatar } from '@/components/liquid/avatar';
import { shortAgo } from '@/lib/time';
import { formatCurrency, convertAmount, type CurrencyCode } from '@/utils/currency';
import type { Group } from '@/types';

/** Read-only drill-down into one group, for admins. */
export default function AdminGroupPage() {
  const { groupId } = useParams<{ groupId: string }>();
  const router = useRouter();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const fetchGroup = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}`, { cache: 'no-store' });
      if (res.status === 404) { setNotFound(true); return; }
      const data = await res.json();
      setGroup(data.group ?? null);
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { void fetchGroup(); }, [fetchGroup]);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (notFound || !group) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
        <p className="text-lg font-bold">Group not found</p>
        <button onClick={() => router.push('/admin/dashboard')} className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-white">
          Back to dashboard
        </button>
      </div>
    );
  }

  const base = group.baseCurrency as CurrencyCode;
  const total = group.expenses.reduce((s, e) => s + convertAmount(e.amount, e.currency, base), 0);
  const createdLabel = group.createdAt || group.updatedAt
    ? formatDistanceToNow(new Date(group.createdAt ?? group.updatedAt!), { addSuffix: true })
    : '';

  return (
    <div>
      <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
        <Link href="/admin/dashboard" className="flex items-center gap-0.5 text-[15px] font-medium text-primary">
          <ChevronLeft className="h-5 w-5" strokeWidth={2.5} /> Dashboard
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{group.name}</h1>
          {group.archived && (
            <span className="flex items-center gap-1 rounded-full bg-amber-500/15 px-3 py-1 text-xs font-bold text-amber-600 dark:text-amber-400">
              <Archive className="h-3.5 w-3.5" /> archived
            </span>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          {group.description || 'No description'} · base currency {group.baseCurrency} · created {createdLabel}
        </p>
      </motion.div>

      <div className="mt-8 grid gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          {/* expenses */}
          <div className="card-ios overflow-hidden">
            <h3 className="flex items-center gap-2 border-b border-foreground/[0.06] px-4 py-3 text-[15px] font-bold">
              <Receipt className="h-4 w-4 text-primary" /> Expenses · {formatCurrency(total, base)}
            </h3>
            {group.expenses.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No expenses.</p>
            ) : (
              <ul>
                {group.expenses.map((e, i) => {
                  const payer = group.members.find((m) => m.id === e.paidBy);
                  return (
                    <li key={e.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-foreground/[0.06]' : ''}`}>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">{e.description}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {payer?.name ?? '—'} · {e.category} · {shortAgo(new Date(e.date))} ago
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[14px] font-bold tabular-nums">{formatCurrency(e.amount, e.currency)}</p>
                        {e.currency !== base && (
                          <p className="text-[10px] text-muted-foreground tabular-nums">≈ {formatCurrency(convertAmount(e.amount, e.currency, base), base)}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* settlements */}
          <div className="card-ios overflow-hidden">
            <h3 className="flex items-center gap-2 border-b border-foreground/[0.06] px-4 py-3 text-[15px] font-bold">
              <HandCoins className="h-4 w-4 text-primary" /> Recorded payments ({group.settlements?.length ?? 0})
            </h3>
            {(group.settlements ?? []).length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No payments recorded.</p>
            ) : (
              <ul>
                {(group.settlements ?? []).map((st, i) => {
                  const from = group.members.find((m) => m.id === st.from);
                  const to = group.members.find((m) => m.id === st.to);
                  return (
                    <li key={st.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-foreground/[0.06]' : ''}`}>
                      <div className="min-w-0 flex-1 text-[14px]">
                        <span className="font-semibold">{from?.name ?? '—'}</span>
                        <span className="text-muted-foreground"> paid </span>
                        <span className="font-semibold">{to?.name ?? '—'}</span>
                        {st.note && <span className="text-muted-foreground"> · {st.note}</span>}
                      </div>
                      <p className="text-[14px] font-bold tabular-nums text-green-500">{formatCurrency(st.amount, st.currency as CurrencyCode)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        {/* members */}
        <div className="lg:col-span-2">
          <div className="card-ios overflow-hidden">
            <h3 className="flex items-center gap-2 border-b border-foreground/[0.06] px-4 py-3 text-[15px] font-bold">
              <Users2 className="h-4 w-4 text-primary" /> Members ({group.members.length})
            </h3>
            <ul>
              {group.members.map((m, i) => (
                <li key={m.id} className={`flex items-center gap-3 px-4 py-3 ${i > 0 ? 'border-t border-foreground/[0.06]' : ''}`}>
                  <Avatar name={m.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{m.name}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{m.email}</p>
                  </div>
                  <span className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-2 py-0.5 text-[11px] font-bold text-foreground/60">
                    <Coins className="h-3 w-3" /> {m.preferredCurrency}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
