'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { shortAgo } from '@/lib/time';
import {
  ChevronLeft, Share2, Check, Plus, Receipt, Wallet, ChartPie, Users, Coins, TrendingUp, Hash,
  History, BellRing, BellOff, Archive, ArchiveRestore, Repeat, Trash2, HandCoins, Loader2, UserPlus,
  Shield, Copy, Upload, PiggyBank, Mail, QrCode, Smartphone, Vote, Eye, ImagePlus, Layers, Sheet,
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { Group, Member, Expense, ActivityEntry, RecurringFrequency, Settlement as SettlementType, MemberRole, MoneyRequest, Pot } from '@/types';
import { haptic } from '@/lib/haptics';
import { useTranslations } from 'next-intl';
import { expenseSharesAbsolute, expensePayersAbsolute, isCounted } from '@/lib/split';
import { exportGroupPdf } from '@/lib/export-pdf';
import type { CurrencyCode } from '@/utils/currency';
import { formatCurrency, formatCompact, convertAmount, expenseInBase, getCurrencyRate } from '@/utils/currency';
import { cn } from '@/lib/utils';
import { StatusBar } from '@/components/liquid/status-bar';
import { TabBar } from '@/components/liquid/tab-bar';
import { ThemeToggle } from '@/components/liquid/theme-toggle';
import { BottomSheet } from '@/components/liquid/bottom-sheet';
import { Skeleton } from '@/components/liquid/skeleton';
import { GroupIcon } from '@/components/group-icon';
import { rememberGroup } from '@/lib/recent';
import { Tour } from '@/components/tour';
import { Avatar } from '@/components/liquid/avatar';
import { IosIcon } from '@/components/liquid/ios-icon';
import { ExpenseList } from './expense-list';
import { ExpenseForm } from './expense-form';
import { ExpenseAnalytics } from './expense-analytics';
import { ManageMembers } from './manage-members';
import { PollsPanel } from './polls-panel';
import { SheetsPanel } from './sheets-panel';

type Tab = 'expenses' | 'balances' | 'analytics' | 'members' | 'activity' | 'polls';

function useTabs(t: ReturnType<typeof useTranslations<'group'>>): { id: Tab; label: string; icon: typeof Receipt }[] {
  return [
    { id: 'expenses', label: t('tabs.expenses'), icon: Receipt },
    { id: 'balances', label: t('tabs.balances'), icon: Wallet },
    { id: 'analytics', label: t('tabs.charts'), icon: ChartPie },
    { id: 'members', label: t('tabs.members'), icon: Users },
    { id: 'polls', label: t('tabs.polls'), icon: Vote },
    { id: 'activity', label: t('tabs.activity'), icon: History },
  ];
}

const POLLING_INTERVAL = 3000;

type NetRow = { member: Member; amount: number; amountOwn: number; paidOwn: number; shareOwn: number };
type Settlement = { from: Member; to: Member; amount: number; amountPayee: number };
type Balances = { net: NetRow[]; settlements: Settlement[] };

/** Net balance + settle-up cards. Reused in the Balances tab and in the
 *  desktop sidebar next to the expense list. */
function BalancesPanel({
  balances,
  baseCurrency,
  onCopy,
  members,
  recorded = [],
  onRecordPayment,
  onNudge,
  onDeleteSettlement,
  shareLink,
  requests = [],
  viewerMemberId,
  onRequestMoney,
  onResolveRequest,
  pots = [],
  canManagePots = false,
  onCreatePot,
  onContributePot,
  onDeletePot,
  onSettleAll,
  fxDelta,
  rounding,
}: {
  balances: Balances;
  baseCurrency: CurrencyCode;
  onCopy: () => void;
  members: Member[];
  recorded?: SettlementType[];
  onRecordPayment?: () => void;
  onNudge?: (s: Settlement) => void;
  onDeleteSettlement?: (id: string) => void;
  shareLink?: string;
  requests?: MoneyRequest[];
  viewerMemberId?: string | null;
  onRequestMoney?: () => void;
  onResolveRequest?: (id: string, action: 'approve' | 'decline' | 'pay') => void;
  pots?: Pot[];
  canManagePots?: boolean;
  onCreatePot?: () => void;
  onContributePot?: (potId: string) => void;
  onDeletePot?: (potId: string) => void;
  onSettleAll?: () => void;
  fxDelta?: number | null;
  rounding?: Record<string, number>;
}) {
  const t = useTranslations('group');
  const nameOf = (id: string) => members.find((m) => m.id === id)?.name ?? 'Someone';
  return (
    <div className="space-y-4">
      <div className="card-ios p-4">
        <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
          <Wallet className="h-4 w-4 text-primary" /> {t('netBalance')}
        </h3>
        <div className="space-y-1">
          {balances.net.map(({ member, amount, amountOwn, paidOwn, shareOwn }) => (
            <div key={member.id} className="flex items-center gap-3 rounded-2xl px-2 py-2 active:bg-foreground/[0.04]">
              <Avatar name={member.name} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-semibold">{member.name}</p>
                <p className="truncate text-[11px] text-muted-foreground tabular-nums">
                  paid {formatCurrency(paidOwn, member.preferredCurrency)} · share {formatCurrency(shareOwn, member.preferredCurrency)}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <p className={cn('text-[15px] font-bold tabular-nums', amount > 0.005 ? 'text-green-500' : amount < -0.005 ? 'text-red-500' : 'text-muted-foreground')}>
                  {amount >= 0 ? '+' : '−'}{formatCurrency(Math.abs(amountOwn), member.preferredCurrency)}
                </p>
                {member.preferredCurrency !== baseCurrency && (
                  <p className="text-[10px] text-muted-foreground tabular-nums">
                    ≈ {formatCurrency(Math.abs(amount), baseCurrency)}
                  </p>
                )}
              </div>
            </div>
          ))}
          {balances.net.length === 0 && <p className="px-2 py-4 text-sm text-muted-foreground">Add members to see balances.</p>}
        </div>
        {fxDelta !== undefined && fxDelta !== null && Math.abs(fxDelta) >= 0.01 && (
          <p className="mt-1 rounded-xl bg-foreground/[0.04] px-3 py-1.5 text-[11px] font-semibold text-muted-foreground tabular-nums">
            FX at today&apos;s rate vs entry: {fxDelta >= 0 ? '+' : '−'}{formatCurrency(Math.abs(fxDelta), baseCurrency)}
            {fxDelta >= 0 ? ' — recorded cheaper than now' : ' — costs more at today&apos;s rate'}
          </p>
        )}
        {rounding && Object.values(rounding).some((v) => Math.abs(v) >= 0.01) && (
          <p className="mt-1 rounded-xl bg-foreground/[0.04] px-3 py-1.5 text-[11px] font-semibold text-muted-foreground">
            Rounding absorbed by:{' '}
            {Object.entries(rounding).filter(([, v]) => Math.abs(v) >= 0.01)
              .map(([id, v]) => `${nameOf(id)} ${v >= 0 ? '+' : '−'}${formatCurrency(Math.abs(v), baseCurrency)}`)
              .join(' · ')}
          </p>
        )}
      </div>

      <div className="card-ios p-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <h3 className="flex items-center gap-2 text-[15px] font-bold">
            <Receipt className="h-4 w-4 text-primary" /> {t('settleUp')}
          </h3>
          <div className="flex items-center gap-1.5">
            {balances.settlements.length > 0 && (
              <button
                onClick={onCopy}
                className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary active:scale-95"
              >
                {t('copySummary')}
              </button>
            )}
            {balances.settlements.length > 0 && onSettleAll && (
              <button
                onClick={onSettleAll}
                title="Record one payment per outstanding debt — clears everything"
                className="flex items-center gap-1 rounded-full bg-green-500/15 px-3 py-1.5 text-xs font-bold text-green-600 active:scale-95 dark:text-green-400"
              >
                <Layers className="h-3 w-3" /> Settle all
              </button>
            )}
            {onRequestMoney && (
              <button
                onClick={onRequestMoney}
                className="rounded-full bg-foreground/[0.07] px-3 py-1.5 text-xs font-bold text-foreground/70 active:scale-95"
              >
                {t('requestMoney')}
              </button>
            )}
            {onRecordPayment && (
              <button
                onClick={onRecordPayment}
                className="rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-ios active:scale-95"
              >
                Record payment
              </button>
            )}
          </div>
        </div>
        {balances.settlements.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">Add an expense to generate settlements.</p>
        ) : (
          <div className="space-y-1">
            {balances.settlements.map((st, i) => (
              <div key={i} className="flex items-center gap-3 rounded-2xl px-2 py-2.5 active:bg-foreground/[0.04]">
                <Avatar name={st.from.name} size={34} />
                <div className="min-w-0 flex-1 text-[14px]">
                  <span className="font-semibold">{st.from.name}</span>
                  <span className="text-muted-foreground"> pays </span>
                  <span className="font-semibold">{st.to.name}</span>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <div className="text-right">
                    <p className="text-[15px] font-bold tabular-nums text-primary">
                      {formatCurrency(st.amountPayee, st.to.preferredCurrency)}
                    </p>
                    {st.to.preferredCurrency !== baseCurrency && (
                      <p className="text-[10px] text-muted-foreground tabular-nums">
                        ≈ {formatCurrency(st.amount, baseCurrency)}
                      </p>
                    )}
                  </div>
                  {st.to.paymentHandle && (
                    <a
                      href={`upi://pay?pa=${encodeURIComponent(st.to.paymentHandle)}&pn=${encodeURIComponent(st.to.name)}&am=${st.amountPayee.toFixed(2)}&cu=${st.to.preferredCurrency}&tn=${encodeURIComponent(`Settle up · ${st.from.name} → ${st.to.name}`)}`}
                      onClick={() => haptic(10)}
                      title={`Pay ${st.to.name} via UPI (${st.to.paymentHandle})`}
                      className="flex h-7 shrink-0 items-center gap-1 rounded-full bg-green-500/15 px-2 text-[10px] font-bold text-green-600 transition-all active:scale-90 dark:text-green-400"
                    >
                      <Smartphone className="h-3 w-3" /> UPI
                    </a>
                  )}
                  {onNudge && (
                    <button
                      onClick={() => onNudge(st)}
                      aria-label={`Nudge ${st.from.name}`}
                      title="Copy a friendly reminder"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/50 transition-all active:scale-90"
                    >
                      <BellRing className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {(requests.length > 0 || onRequestMoney) && (
        <div className="card-ios p-4">
          <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
            <HandCoins className="h-4 w-4 text-primary" /> {t('requests')}
            {requests.filter((r) => r.status === 'pending').length > 0 && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">
                {requests.filter((r) => r.status === 'pending').length} pending
              </span>
            )}
          </h3>
          {requests.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Ask a member to pay you back — it lands here and can be marked paid in one tap.</p>
          ) : (
            <div className="space-y-1">
              {requests.map((r) => {
                const isPending = r.status === 'pending';
                const canResolve = isPending && viewerMemberId === r.to;
                return (
                  <div key={r.id} className={cn('flex items-center gap-3 rounded-2xl px-2 py-2.5', !isPending && 'opacity-55')}>
                    <Avatar name={nameOf(r.from)} size={32} />
                    <div className="min-w-0 flex-1 text-[13px]">
                      <span className="font-semibold">{nameOf(r.from)}</span>
                      <span className="text-muted-foreground"> requests </span>
                      <span className="font-bold tabular-nums">{formatCurrency(r.amount, r.currency as CurrencyCode)}</span>
                      <span className="text-muted-foreground"> from </span>
                      <span className="font-semibold">{nameOf(r.to)}</span>
                      {r.note && <span className="block truncate text-[11px] text-muted-foreground">{r.note}</span>}
                      <span className={cn(
                        'ml-1.5 rounded-full px-1.5 py-px text-[9px] font-bold uppercase',
                        isPending ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                          : r.status === 'paid' ? 'bg-green-500/15 text-green-600 dark:text-green-400'
                          : r.status === 'approved' ? 'bg-primary/10 text-primary'
                          : 'bg-foreground/[0.08] text-foreground/50'
                      )}>{r.status}</span>
                    </div>
                    {canResolve && onResolveRequest && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          onClick={() => onResolveRequest(r.id, 'pay')}
                          className="rounded-full bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white active:scale-95"
                        >
                          Paid
                        </button>
                        <button
                          onClick={() => onResolveRequest(r.id, 'decline')}
                          className="rounded-full bg-foreground/[0.07] px-2.5 py-1.5 text-[11px] font-bold text-foreground/60 active:scale-95"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {(pots.length > 0 || onCreatePot) && (
        <div className="card-ios p-4">
          <div className="mb-2 flex items-center justify-between px-1">
            <h3 className="flex items-center gap-2 text-[15px] font-bold">
              <PiggyBank className="h-4 w-4 text-primary" /> {t('pots')}
            </h3>
            {onCreatePot && (
              <button
                onClick={onCreatePot}
                className="rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary active:scale-95"
              >
                New pot
              </button>
            )}
          </div>
          {pots.length === 0 ? (
            <p className="px-2 py-3 text-sm text-muted-foreground">Group savings goals — e.g. “Villa deposit”. Contributions are tracked here.</p>
          ) : (
            <div className="space-y-3">
              {pots.map((pot) => {
                const pct = Math.min(100, (pot.total / Math.max(1, pot.targetAmount)) * 100);
                return (
                  <div key={pot.id} className="rounded-2xl px-2 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-bold">{pot.name}</p>
                        <p className="text-[11px] tabular-nums text-muted-foreground">
                          {formatCurrency(pot.total, pot.currency as CurrencyCode)} of {formatCurrency(pot.targetAmount, pot.currency as CurrencyCode)}
                        </p>
                      </div>
                      <span className="shrink-0 text-[12px] font-extrabold tabular-nums text-primary">{Math.round(pct)}%</span>
                      {onContributePot && (
                        <button
                          onClick={() => onContributePot(pot.id)}
                          className="shrink-0 rounded-full bg-primary px-2.5 py-1.5 text-[11px] font-bold text-white active:scale-95"
                        >
                          Add
                        </button>
                      )}
                      {canManagePots && onDeletePot && (
                        <button
                          onClick={() => onDeletePot(pot.id)}
                          aria-label="Delete pot"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/30 transition-all hover:text-destructive active:scale-90"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-foreground/[0.07]">
                      <div
                        className={cn('h-full rounded-full transition-all', pct >= 100 ? 'bg-green-500' : 'bg-primary/80')}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    {pot.contributions.length > 0 && (
                      <div className="mt-1.5 flex -space-x-1.5 px-2">
                        {[...new Set(pot.contributions.map((c) => c.memberId))].slice(0, 6).map((mid) => (
                          <Avatar key={mid} name={nameOf(mid)} size={20} className="ring-2 ring-background" />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {recorded.length > 0 && (
        <div className="card-ios p-4">
          <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
            <HandCoins className="h-4 w-4 text-primary" /> {t('payments')}
          </h3>
          <div className="space-y-1">
            {recorded.map((r) => (
              <div key={r.id} className="flex items-center gap-3 rounded-2xl px-2 py-2">
                <Avatar name={nameOf(r.from)} size={30} />
                <div className="min-w-0 flex-1 text-[13px]">
                  <span className="font-semibold">{nameOf(r.from)}</span>
                  <span className="text-muted-foreground"> paid </span>
                  <span className="font-semibold">{nameOf(r.to)}</span>
                  {r.note && <span className="block truncate text-[11px] text-muted-foreground">{r.note}</span>}
                </div>
                <p className="shrink-0 text-[13px] font-bold tabular-nums text-green-500">
                  {formatCurrency(r.amount, r.currency as CurrencyCode)}
                </p>
                {onDeleteSettlement && (
                  <button
                    onClick={() => onDeleteSettlement(r.id)}
                    aria-label="Undo payment"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/30 transition-all hover:text-destructive active:scale-90"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function computeStats(group: Group) {
  const base = group.baseCurrency;
  const counted = group.expenses.filter(isCounted);
  const total = counted.reduce(
    (sum, e) => sum + expenseInBase(e, base),
    0
  );
  const latest = group.expenses[0]; // API returns newest first
  const perPerson = group.members.length > 0 ? total / group.members.length : 0;
  return { total, latest, perPerson, count: counted.length };
}

function computeBalances(group: Group): Balances {
    if (!group) return { net: [], settlements: [] };
    const base = group.baseCurrency;
    const net: Record<string, number> = {};
    const paid: Record<string, number> = {};
    const share: Record<string, number> = {};
    for (const m of group.members) { net[m.id] = 0; paid[m.id] = 0; share[m.id] = 0; }

    const memberIds = group.members.map((m) => m.id);
    for (const e of group.expenses) {
      if (!isCounted(e)) continue; // pending approval doesn't count yet
      // per-member owed amounts (expense currency) → base
      const shares = expenseSharesAbsolute(e as never, memberIds);
      for (const [pid, v] of Object.entries(shares)) {
        const vb = expenseInBase({ amount: v, currency: e.currency as CurrencyCode, fxRate: e.fxRate }, base);
        if (net[pid] !== undefined) net[pid] -= vb;
        if (share[pid] !== undefined) share[pid] += vb;
      }
      // multi-payer support: payers = { memberId: amount in expense currency }
      const payers = expensePayersAbsolute(e as never);
      for (const [pid, v] of Object.entries(payers)) {
        const pv = expenseInBase({ amount: v, currency: e.currency as CurrencyCode, fxRate: e.fxRate }, base);
        if (net[pid] !== undefined) { net[pid] += pv; paid[pid] += pv; }
      }
    }

    // recorded payments reduce what is owed
    for (const st of group.settlements ?? []) {
      const amt = convertAmount(st.amount, st.currency as CurrencyCode, base);
      if (net[st.from] !== undefined) net[st.from] += amt;
      if (net[st.to] !== undefined) net[st.to] -= amt;
    }

    const toOwn = (m: Member, v: number) => convertAmount(v, base, m.preferredCurrency as CurrencyCode);

    const netList: NetRow[] = group.members
      .map((m) => ({
        member: m,
        amount: net[m.id] ?? 0,
        amountOwn: toOwn(m, net[m.id] ?? 0),
        paidOwn: toOwn(m, paid[m.id] ?? 0),
        shareOwn: toOwn(m, share[m.id] ?? 0),
      }))
      .sort((a, b) => b.amount - a.amount);

    // greedy settlement in base currency, then shown in the payee's currency
    const debtors = netList.filter((n) => n.amount < -0.005).map((n) => ({ ...n, amount: -n.amount })).sort((a, b) => b.amount - a.amount);
    const creditors = netList.filter((n) => n.amount > 0.005).sort((a, b) => b.amount - a.amount);
    const settlements: Settlement[] = [];
    let i = 0, j = 0;
    while (i < debtors.length && j < creditors.length) {
      const pay = Math.min(debtors[i].amount, creditors[j].amount);
      settlements.push({ from: debtors[i].member, to: creditors[j].member, amount: pay, amountPayee: toOwn(creditors[j].member, pay) });
      debtors[i].amount -= pay;
      creditors[j].amount -= pay;
      if (debtors[i].amount < 0.005) i++;
      if (creditors[j].amount < 0.005) j++;
    }

    return { net: netList, settlements };
  
}

const OUTBOX_KEY = 'xsplitter.outbox';
type OutboxEntry = { groupId: string; expense: Omit<Expense, 'id'>; repeat?: RecurringFrequency | 'none'; ts: number };

export function ExpenseSplitterApp({ groupId }: { groupId: string }) {
  const router = useRouter();
  const t = useTranslations('group');
  const TABS = useTabs(t);
  const searchParams = useSearchParams();
  const [group, setGroup] = useState<Group | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('expenses');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [initialExpense, setInitialExpense] = useState<Partial<Expense> | undefined>(undefined);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [settleOpen, setSettleOpen] = useState(false);
  const [settleFrom, setSettleFrom] = useState('');
  const [settleTo, setSettleTo] = useState('');
  const [settleAmount, setSettleAmount] = useState('');
  const [settleNote, setSettleNote] = useState('');
  const [settleBusy, setSettleBusy] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [reqTo, setReqTo] = useState('');
  const [reqAmount, setReqAmount] = useState('');
  const [reqNote, setReqNote] = useState('');
  const [reqBusy, setReqBusy] = useState(false);
  const [potCreateOpen, setPotCreateOpen] = useState(false);
  const [potName, setPotName] = useState('');
  const [potTarget, setPotTarget] = useState('');
  const [potBusy, setPotBusy] = useState(false);
  const [contributeFor, setContributeFor] = useState<string | null>(null);
  const [contribAmount, setContribAmount] = useState('');
  const [contribNote, setContribNote] = useState('');
  const [me, setMe] = useState<{ id: string; email: string; name: string } | null>(null);
  const [viewerRole, setViewerRole] = useState<MemberRole | null>(null);
  const canManage = viewerRole === 'owner' || viewerRole === 'admin';
  const [claiming, setClaiming] = useState(false);
  const [claimDone, setClaimDone] = useState(false);
  const [importing, setImporting] = useState(false);
  const importRef = useRef<HTMLInputElement | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);
  const [shareStats, setShareStats] = useState<{ views: number; lastViewedAt: string | null } | null>(null);
  const [sheetsOpen, setSheetsOpen] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const coverRef = useRef<HTMLInputElement | null>(null);

  // who is signed in (drives the claim banner)
  useEffect(() => {
    fetch('/api/auth/me')
      .then((r) => r.json())
      .then((d) => setMe(d.user ?? null))
      .catch(() => setMe(null));
  }, []);

  // quick-add deep link: /groups/<id>?add=1 opens the sheet
  useEffect(() => {
    if (searchParams.get('add') === '1') queueMicrotask(() => setSheetOpen(true));
    const sheet = searchParams.get('sheet');
    if (sheet === 'connected') { toast.success('Google account connected — now paste your sheet URL'); queueMicrotask(() => setSheetsOpen(true)); }
    if (sheet === 'error') toast.error('Google connection failed — try again');
  }, [searchParams]);

  // offline outbox: flush queued expenses when back online
  const fetchGroupRef = useRef<() => Promise<void>>(async () => {});
  const flushOutbox = useCallback(async () => {
    if (typeof window === 'undefined') return;
    let queue: OutboxEntry[] = [];
    try { queue = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch { return; }
    if (queue.length === 0) return;
    const remaining: OutboxEntry[] = [];
    for (const entry of queue) {
      try {
        const res = await fetch(`/api/groups/${entry.groupId}/expenses`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(entry.expense),
        });
        if (!res.ok) throw new Error('failed');
        if (entry.repeat && entry.repeat !== 'none') {
          await fetch(`/api/groups/${entry.groupId}/recurring`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...entry.expense, frequency: entry.repeat, nextDue: entry.expense.date }),
          });
        }
        toast.success(`Synced offline expense "${entry.expense.description}"`);
      } catch {
        remaining.push(entry);
      }
    }
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(remaining));
    if (remaining.length < queue.length) void fetchGroupRef.current();
  }, []);

  useEffect(() => {
    void flushOutbox();
    const onOnline = () => void flushOutbox();
    const t = setInterval(() => void flushOutbox(), 10000);
    window.addEventListener('online', onOnline);
    return () => { window.removeEventListener('online', onOnline); clearInterval(t); };
  }, [flushOutbox]);

  const shareLink = typeof window !== 'undefined' ? `${window.location.origin}/groups/${groupId}` : '';

  const fetchGroup = useCallback(async () => {
    try {
      const response = await fetch(`/api/groups/${groupId}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
      });
      if (!response.ok) throw new Error('Failed to fetch group');
      const data = await response.json();
      if (!data.group) throw new Error('Group not found');
      setGroup((prev) => (JSON.stringify(prev) === JSON.stringify(data.group) ? prev : data.group));
      setViewerRole(data.viewerRole ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load group');
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchGroupRef.current = fetchGroup;
    void Promise.resolve().then(() => fetchGroup());
  }, [fetchGroup]);

  // remember this share link on this device (powers "Continue" chips)
  useEffect(() => {
    rememberGroup(groupId);
  }, [groupId]);

  // activity feed — refreshed when the tab is open and on each poll
  const fetchActivity = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/activity`, { cache: 'no-store' });
      const data = await res.json();
      setActivity(data.activity ?? []);
    } catch { /* non-fatal */ }
  }, [groupId]);

  useEffect(() => {
    if (tab === 'activity') queueMicrotask(() => void fetchActivity());
  }, [tab, fetchActivity, group]);


  useEffect(() => {
    const t = setInterval(() => {
      if (!loading) fetchGroup();
    }, POLLING_INTERVAL);
    return () => clearInterval(t);
  }, [fetchGroup, loading]);

  const copyLink = useCallback(() => {
    navigator.clipboard.writeText(shareLink).then(() => {
      setCopied(true);
      toast.success('Link copied');
      setTimeout(() => setCopied(false), 2000);
    });
  }, [shareLink]);

  /** If the API says 401, bounce to login (mutations require a session). */
  const gateAuth = (res: Response): boolean => {
    if (res.status !== 401) return false;
    toast.error('Sign in required for this action');
    router.push(`/login?next=${encodeURIComponent(`/groups/${groupId}`)}`);
    return true;
  };

  const handleAddExpense = async (expense: Omit<Expense, 'id'> & { id?: string }, repeat?: RecurringFrequency | 'none') => {
    let created: Expense | null = null;
    // edit-in-place when the form was opened from an existing expense
    if (expense.id) {
      const { id, ...patch } = expense;
      const res = await fetch(`/api/groups/${groupId}/expenses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed to update expense');
      haptic(12);
      toast.success('Expense updated');
      setSheetOpen(false);
      setInitialExpense(undefined);
      await fetchGroup();
      return data.expense ?? null;
    }
    try {
      const res = await fetch(`/api/groups/${groupId}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(expense),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed to add expense');
      haptic([10, 30, 10]);
      created = data.expense ?? null;
    } catch (err) {
      // network failure → queue locally, sync when back online
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const queue: OutboxEntry[] = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
        queue.push({ groupId, expense, repeat, ts: Date.now() });
        localStorage.setItem(OUTBOX_KEY, JSON.stringify(queue));
        toast.success('Offline — expense queued, will sync automatically');
        setSheetOpen(false);
        setInitialExpense(undefined);
        return;
      }
      throw err;
    }
    if (repeat && repeat !== 'none') {
      await fetch(`/api/groups/${groupId}/recurring`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...expense, frequency: repeat, nextDue: expense.date }),
      });
      toast.success(`Expense added — repeats ${repeat}`);
    } else {
      toast.success('Expense added');
    }
    setSheetOpen(false);
    setInitialExpense(undefined);
    await fetchGroup();
    return created;
  };

  const handleDuplicateExpense = (expense: Expense) => {
    const { id: _id, recurringKey: _rk, ...rest } = expense;
    setInitialExpense({ ...rest, date: new Date().toISOString() });
    setSheetOpen(true);
  };

  const handleEditExpense = (expense: Expense) => {
    setInitialExpense(expense);
    setSheetOpen(true);
  };

  const handleTogglePin = async (expense: Expense) => {
    try {
      const res = await fetch(`/api/groups/${groupId}/expenses/${expense.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pinned: !expense.pinned }),
      });
      if (!res.ok) throw new Error('failed');
      haptic(10);
      await fetchGroup();
    } catch { toast.error('Could not update pin'); }
  };

  const handleSettleAll = async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/settlements/settle-all`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'failed');
      toast.success(data.count > 0 ? `Recorded ${data.count} payment${data.count === 1 ? '' : 's'} — all settled` : 'Nothing to settle');
      await fetchGroup();
    } catch (err) { toast.error(err instanceof Error ? err.message : 'Settle all failed'); }
  };

  const handleCoverUpload = async (f: File) => {
    if (f.size > 5 * 1024 * 1024) { toast.error('Image too large (max 5 MB)'); return; }
    setCoverBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await fetch(`/api/groups/${groupId}/cover`, { method: 'POST', body: fd });
      if (!res.ok) throw new Error('failed');
      toast.success('Cover photo updated');
      await fetchGroup();
    } catch { toast.error('Cover upload failed'); } finally { setCoverBusy(false); }
  };

  const handleApproveExpense = async (expenseId: string) => {
    const res = await fetch(`/api/groups/${groupId}/expenses/${expenseId}/approve`, { method: 'POST' });
    if (gateAuth(res)) return;
    if (!res.ok) { toast.error('Could not approve'); return; }
    haptic(15);
    toast.success('Expense approved');
    await fetchGroup();
  };

  // per-group notification mute
  const [muted, setMuted] = useState(false);
  useEffect(() => {
    fetch(`/api/groups/${groupId}/mute`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setMuted(!!d.muted); })
      .catch(() => {});
  }, [groupId]);
  const toggleMute = async () => {
    const next = !muted;
    const res = await fetch(`/api/groups/${groupId}/mute`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ muted: next }),
    });
    if (gateAuth(res)) return;
    if (res.ok) { setMuted(next); toast.success(next ? 'Notifications muted for this group' : 'Notifications unmuted'); }
  };

  // QR invite
  const [qrOpen, setQrOpen] = useState(false);

  const handleDeleteRecurring = async (recurringId: string) => {
    const res = await fetch(`/api/groups/${groupId}/recurring/${recurringId}`, { method: 'DELETE' });
    if (gateAuth(res)) return;
    if (!res.ok) { toast.error('Could not delete'); return; }
    toast.success('Recurring expense stopped');
    await fetchGroup();
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(settleAmount);
    if (!settleFrom || !settleTo || !amount || amount <= 0 || settleFrom === settleTo) {
      toast.error('Pick two different members and an amount');
      return;
    }
    setSettleBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/settlements`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: settleFrom,
          to: settleTo,
          amount,
          currency: group?.baseCurrency,
          note: settleNote.trim(),
        }),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed');
      haptic([10, 30, 10]);
      toast.success('Payment recorded');
      setSettleOpen(false);
      setSettleAmount('');
      setSettleNote('');
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to record payment');
    } finally {
      setSettleBusy(false);
    }
  };

  const handleDeleteSettlement = async (settlementId: string) => {
    const res = await fetch(`/api/groups/${groupId}/settlements/${settlementId}`, { method: 'DELETE' });
    if (gateAuth(res)) return;
    if (!res.ok) { toast.error('Could not undo'); return; }
    toast.success('Payment removed');
    await fetchGroup();
  };

  const viewerMemberId = useMemo(() => {
    if (!me || !group) return null;
    return group.members.find((m) => m.email && m.email.toLowerCase() === me.email.toLowerCase())?.id ?? null;
  }, [me, group]);

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(reqAmount);
    if (!reqTo || !amount || amount <= 0) { toast.error('Pick a member and an amount'); return; }
    setReqBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: reqTo, amount, currency: group?.baseCurrency, note: reqNote.trim() }),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Request sent');
      setRequestOpen(false);
      setReqAmount('');
      setReqNote('');
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send request');
    } finally {
      setReqBusy(false);
    }
  };

  const handleResolveRequest = async (id: string, action: 'approve' | 'decline' | 'pay') => {
    const res = await fetch(`/api/groups/${groupId}/requests/${id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    if (gateAuth(res)) return;
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      toast.error(data.error || 'Could not update request');
      return;
    }
    toast.success(action === 'pay' ? 'Marked paid — settlement recorded' : action === 'approve' ? 'Request approved' : 'Request declined');
    await fetchGroup();
  };

  const handleCreatePot = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = parseFloat(potTarget);
    if (!potName.trim() || !target || target <= 0) { toast.error('Name and a positive target required'); return; }
    setPotBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/pots`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: potName.trim(), targetAmount: target, currency: group?.baseCurrency }),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Pot created');
      haptic(15);
      setPotCreateOpen(false);
      setPotName('');
      setPotTarget('');
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create pot');
    } finally {
      setPotBusy(false);
    }
  };

  const handleContribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contributeFor) return;
    const amount = parseFloat(contribAmount);
    if (!amount || amount <= 0) { toast.error('Enter an amount'); return; }
    setPotBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/pots/${contributeFor}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          memberId: viewerMemberId ?? group?.members[0]?.id,
          amount,
          note: contribNote.trim(),
        }),
      });
      const data = await res.json();
      if (gateAuth(res)) throw new Error('auth required');
      if (!res.ok) throw new Error(data.error || 'Failed');
      toast.success('Added to pot');
      haptic(15);
      setContributeFor(null);
      setContribAmount('');
      setContribNote('');
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not contribute');
    } finally {
      setPotBusy(false);
    }
  };

  const handleDeletePot = async (potId: string) => {
    const res = await fetch(`/api/groups/${groupId}/pots/${potId}`, { method: 'DELETE' });
    if (gateAuth(res)) return;
    if (!res.ok) { toast.error('Could not delete pot'); return; }
    toast.success('Pot deleted');
    await fetchGroup();
  };

  const copyInboundEmail = async () => {
    const res = await fetch(`/api/groups/${groupId}/email`);
    if (gateAuth(res)) return;
    const data = await res.json();
    if (data.inboundEmail) {
      await navigator.clipboard.writeText(data.inboundEmail);
      toast.success(`Copied ${data.inboundEmail} — email an expense there to import it`);
    } else {
      toast.error('Email import not available');
    }
  };

  // keyboard shortcuts from the command palette (xs:* events)
  const copyLinkRef = useRef(copyLink);
  useEffect(() => { copyLinkRef.current = copyLink; }, [copyLink]);
  useEffect(() => {
    const onAdd = () => { setInitialExpense(undefined); setSheetOpen(true); };
    const onCopy = () => copyLinkRef.current();
    const onTab = (e: Event) => setTab(((e as CustomEvent).detail ?? 'expenses') as Tab);
    const onSearch = () => document.querySelector<HTMLInputElement>('[data-search]')?.focus();
    window.addEventListener('xs:add-expense', onAdd);
    window.addEventListener('xs:copy-link', onCopy);
    window.addEventListener('xs:tab', onTab);
    window.addEventListener('xs:focus-search', onSearch);
    return () => {
      window.removeEventListener('xs:add-expense', onAdd);
      window.removeEventListener('xs:copy-link', onCopy);
      window.removeEventListener('xs:tab', onTab);
      window.removeEventListener('xs:focus-search', onSearch);
    };
  }, []);

  const nudge = (st: Settlement) => {
    const msg = `Hi ${st.from.name} 👋 you owe ${st.to.name} ${formatCurrency(st.amountPayee, st.to.preferredCurrency)} for ${group?.name}. Settle here: ${shareLink}`;
    navigator.clipboard.writeText(msg).then(() => toast.success('Reminder copied — paste it anywhere'));
  };

  const toggleArchive = async () => {
    if (!group) return;
    const res = await fetch(`/api/groups/${groupId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ archived: !group.archived }),
    });
    if (gateAuth(res)) return;
    if (res.ok) {
      toast.success(group.archived ? 'Group restored' : 'Group archived');
      await fetchGroup();
    } else {
      toast.error('Could not update the group');
    }
  };

  const handleClaim = async () => {
    setClaiming(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/claim`, { method: 'POST' });
      const data = await res.json();
      if (gateAuth(res)) return;
      if (!res.ok) throw new Error(data.error || 'Failed to claim');
      toast.success(data.claimed ? 'You now own this group' : 'Group already claimed');
      setClaimDone(true);
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not claim group');
    } finally {
      setClaiming(false);
    }
  };

  const handleClone = async () => {
    const res = await fetch(`/api/groups/${groupId}/clone`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await res.json();
    if (gateAuth(res)) return;
    if (!res.ok) {
      toast.error(data.error || 'Sign in required to clone');
      return;
    }
    toast.success('Group cloned');
    router.push(`/groups/${data.group.id}`);
  };

  const handleImportFile = async (file: File) => {
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`/api/groups/${groupId}/import`, { method: 'POST', body: fd });
      const data = await res.json();
      if (gateAuth(res)) return;
      if (!res.ok) throw new Error(data.error || 'Import failed');
      toast.success(
        `Imported ${data.imported ?? 0} expense${(data.imported ?? 0) === 1 ? '' : 's'}` +
        (data.errors?.length ? ` · ${data.errors.length} skipped` : '')
      );
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed');
    } finally {
      setImporting(false);
      if (importRef.current) importRef.current.value = '';
    }
  };

  const createShare = async (days: number) => {
    setShareBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/share`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expiresDays: days }),
      });
      const data = await res.json();
      if (gateAuth(res)) return;
      if (!res.ok) throw new Error(data.error || 'Failed');
      const url = `${window.location.origin}${data.url}`;
      await navigator.clipboard.writeText(url);
      toast.success('Public read-only link copied');
      await fetchGroup();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create link');
    } finally {
      setShareBusy(false);
    }
  };

  const revokeShare = async () => {
    setShareBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/share`, { method: 'DELETE' });
      if (gateAuth(res)) return;
      if (res.ok) { toast.success('Public link revoked'); await fetchGroup(); }
    } finally {
      setShareBusy(false);
    }
  };

  const handleExportPdf = () => {
    if (!group || !stats) return;
    exportGroupPdf(group, stats, balances.settlements);
    toast.success('Opening print / PDF export…');
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const res = await fetch(`/api/groups/${groupId}/expenses/${expenseId}`, { method: 'DELETE' });
    if (gateAuth(res)) return;
    if (!res.ok) {
      toast.error('Failed to delete expense');
      return;
    }
    toast.success('Expense moved to trash', {
      action: {
        label: 'Undo',
        onClick: () => {
          fetch(`/api/groups/${groupId}/expenses/${expenseId}/restore`, { method: 'POST' })
            .then((r) => { if (r.ok) { toast.success('Expense restored'); void fetchGroup(); } });
        },
      },
    });
    await fetchGroup();
  };

  const handleMemberAdded = async (member: Omit<Member, 'id'>) => {
    const res = await fetch(`/api/groups/${groupId}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(member),
    });
    const data = await res.json();
    if (gateAuth(res)) throw new Error('auth required');
    if (!res.ok) throw new Error(data.error || 'Failed to add member');
    toast.success(`${member.name} joined the group`);
    await fetchGroup();
  };

  // ---- derived stats -------------------------------------------------------
  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- derived from group state only
  const stats = useMemo(() => (group ? computeStats(group) : null), [group]);

  // ---- balances ------------------------------------------------------------
  // Everything is computed in the group's base currency, then expressed in
  // each member's own preferred currency for display ("who owes whom, how
  // much, in their currency").
  // eslint-disable-next-line react-hooks/preserve-manual-memoization -- derived from group state only
  const balances = useMemo(() => group ? computeBalances(group) : { net: [], settlements: [] }, [group]);

  // FX gain/loss (snapshot rate vs today) + rounding remainder absorbed per payer
  const { fxDelta, rounding } = useMemo(() => {
    if (!group) return { fxDelta: null as number | null, rounding: {} as Record<string, number> };
    const base = group.baseCurrency;
    let fx = 0;
    const rounding: Record<string, number> = {};
    const memberIds = group.members.map((m) => m.id);
    for (const e of group.expenses) {
      if (!isCounted(e)) continue;
      if (e.currency !== base && e.fxRate) {
        try {
          const now = convertAmount(1, e.currency as CurrencyCode, base);
          fx += e.amount * (now - Number(e.fxRate));
        } catch { /* rate unavailable */ }
      }
      const shares = expenseSharesAbsolute(e as never, memberIds);
      const sumShares = Object.values(shares).reduce((s2, v) => s2 + v, 0);
      const rem = e.amount - sumShares;
      if (Math.abs(rem) >= 0.005 && e.paidBy) {
        const remBase = expenseInBase({ amount: rem, currency: e.currency as CurrencyCode, fxRate: e.fxRate }, base);
        rounding[e.paidBy] = (rounding[e.paidBy] ?? 0) + remBase;
      }
    }
    return { fxDelta: fx, rounding };
  }, [group]);

  // share-link analytics when the QR sheet opens
  useEffect(() => {
    if (!qrOpen || !group?.shareToken || !canManage) return;
    void Promise.resolve().then(async () => {
      try {
        const r = await fetch(`/api/groups/${groupId}/share/stats`, { cache: 'no-store' });
        if (r.ok) setShareStats((await r.json()).stats ?? null);
      } catch { /* optional */ }
    });
  }, [qrOpen, group?.shareToken, canManage, groupId]);




  const copySummary = () => {
    if (!group || !stats) return;
    const lines = [
      `${group.name} — ${formatCurrency(stats.total, group.baseCurrency)} across ${stats.count} expense${stats.count === 1 ? '' : 's'}`,
      ...balances.settlements.map((st) => {
        const base = formatCurrency(st.amount, group.baseCurrency);
        const own = st.to.preferredCurrency !== group.baseCurrency
          ? ` (${formatCurrency(st.amountPayee, st.to.preferredCurrency)})`
          : '';
        return `${st.from.name} pays ${st.to.name} ${base}${own}`;
      }),
    ];
    navigator.clipboard.writeText(lines.join('\n')).then(() => toast.success('Summary copied to clipboard'));
  };

  // ---- render --------------------------------------------------------------
  if (loading) {
    return (
      <div className="min-h-dvh">
        <StatusBar />
        <header className="px-4 pt-[calc(env(safe-area-inset-top)+3rem)] sm:px-8 sm:pt-14">
          <Skeleton className="h-9 w-24" />
          <Skeleton className="mt-3 h-8 w-56" />
          <Skeleton className="mt-2.5 h-4 w-40" />
        </header>
        <main className="mx-auto max-w-3xl px-4 pt-4 sm:px-8 lg:max-w-5xl">
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-[84px]" />)}
          </div>
          <div className="mt-4 space-y-3">
            {[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} className="h-16" />)}
          </div>
        </main>
      </div>
    );
  }

  if (error || !group || !stats) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 px-6 text-center">
        <IosIcon icon={Receipt} gradient="from-gray-400 to-gray-600" size={72} />
        <h1 className="text-2xl font-bold tracking-tight">Couldn&apos;t load this group</h1>
        <p className="text-muted-foreground">{error ?? 'Group not found'}</p>
        <button
          onClick={() => router.push('/')}
          className="rounded-full bg-primary px-6 py-3 text-[15px] font-semibold text-white shadow-ios active:scale-95"
        >
          Back home
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-dvh pb-28">
      <StatusBar />

      {/* iOS nav row + large title */}
      <header className="px-4 pt-[calc(env(safe-area-inset-top)+3rem)] sm:px-8 sm:pt-14">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => router.push('/')}
            aria-label="Back to groups"
            className="flex items-center gap-0.5 text-[17px] font-medium text-primary active:scale-95"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
            <span className="hidden sm:inline">{t('back')}</span>
          </button>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            {canManage && (
            <button
              onClick={toggleArchive}
              aria-label={group.archived ? 'Restore group' : 'Archive group'}
              title={group.archived ? 'Restore group' : 'Archive group'}
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full transition-all active:scale-90',
                group.archived ? 'bg-amber-500 text-white shadow-ios' : 'glass text-foreground/70 shadow-ios'
              )}
            >
              {group.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
            </button>
            )}
            <button
              onClick={copyLink}
              aria-label="Copy invite link"
              className={cn(
                'flex h-9 w-9 items-center justify-center rounded-full transition-all active:scale-90',
                copied ? 'bg-green-500 text-white' : 'glass text-foreground/70 shadow-ios'
              )}
            >
              {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
            </button>
            <button
              onClick={() => setSheetOpen(true)}
              aria-label="Add expense"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white shadow-ios-lg transition-transform active:scale-90"
            >
              <Plus className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>

        <div className="mt-2.5 flex items-center gap-3">
          <GroupIcon icon={group.icon} size={40} />
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="min-w-0 truncate text-[30px] leading-tight font-extrabold tracking-tight sm:text-4xl"
          >
            {group.name}
          </motion.h1>
        </div>
        <div className="mt-1.5 flex items-center gap-2.5">
          <div className="flex shrink-0 -space-x-2">
            {group.members.slice(0, 5).map((m) => (
              <Avatar key={m.id} name={m.name} size={24} className="ring-2 ring-background" />
            ))}
            {group.members.length > 5 && (
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-foreground/10 text-[10px] font-bold ring-2 ring-background">
                +{group.members.length - 5}
              </span>
            )}
          </div>
          <p className="min-w-0 flex-1 truncate text-sm font-medium text-muted-foreground">
            {group.members.length} member{group.members.length === 1 ? '' : 's'} · {group.baseCurrency}
          </p>
        </div>
        {group.description && (
          <p className="mt-1 truncate px-0.5 text-[13px] text-muted-foreground">{group.description}</p>
        )}
        {group.coverUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={group.coverUrl} alt={`${group.name} cover`} className="mt-3 h-32 w-full rounded-3xl object-cover ring-1 ring-foreground/10 sm:h-44" />
        )}

        <div className="no-scrollbar mt-2.5 flex flex-nowrap items-center gap-2 overflow-x-auto pb-0.5 [&>*]:shrink-0 sm:flex-wrap sm:overflow-visible sm:pb-0">
          <button
            onClick={handleClone}
            className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
          >
            <Copy className="h-3.5 w-3.5 text-muted-foreground" /> {t('chips.clone')}
          </button>
          <button
            onClick={() => importRef.current?.click()}
            disabled={importing}
            className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95 disabled:opacity-60"
          >
            {importing ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /> : <Upload className="h-3.5 w-3.5 text-muted-foreground" />}
            {t('chips.importCsv')}
          </button>
          {canManage && (
            <button
              onClick={() => setShareOpen(true)}
              className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
            >
              <Share2 className="h-3.5 w-3.5 text-muted-foreground" /> {t('chips.publicLink')}
            </button>
          )}
          <button
            onClick={() => void copyInboundEmail()}
            title="Copy this group's email address — email an expense to import it"
            className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
          >
            <Mail className="h-3.5 w-3.5 text-muted-foreground" /> {t('chips.emailImport')}
          </button>
          <button
            onClick={() => setQrOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
          >
            <QrCode className="h-3.5 w-3.5 text-muted-foreground" /> {t('chips.qr')}
          </button>
          <button
            onClick={() => void toggleMute()}
            className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
          >
            {muted ? <BellOff className="h-3.5 w-3.5 text-muted-foreground" /> : <BellRing className="h-3.5 w-3.5 text-muted-foreground" />}
            {muted ? t('chips.muted') : t('chips.mute')}
          </button>
          {canManage && (
            <button
              onClick={() => coverRef.current?.click()}
              disabled={coverBusy}
              title="Set a cover photo for this group"
              className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95 disabled:opacity-60"
            >
              {coverBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /> : <ImagePlus className="h-3.5 w-3.5 text-muted-foreground" />}
              Cover
            </button>
          )}
          <input
            ref={coverRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Upload cover photo"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleCoverUpload(f);
              e.target.value = '';
            }}
          />
          {canManage && (
            <button
              onClick={() => setSheetsOpen(true)}
              title="Sync this group to Google Sheets"
              className="flex items-center gap-1.5 rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold transition-transform active:scale-95"
            >
              <Sheet className="h-3.5 w-3.5 text-muted-foreground" /> Sheets
            </button>
          )}
          <input
            ref={importRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImportFile(f);
            }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-4 sm:px-8 lg:max-w-5xl">
        {group.archived && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-amber-500/10 px-4 py-3 text-sm font-semibold text-amber-600 dark:text-amber-400">
            <Archive className="h-4 w-4 shrink-0" />
            <span className="flex-1">This group is archived — expenses are read-only in spirit, restore to keep editing.</span>
            <button onClick={toggleArchive} className="rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold active:scale-95">
              Restore
            </button>
          </div>
        )}

        {me && !group.ownerId && !claimDone && (
          <div className="mb-3 flex items-center gap-3 rounded-2xl bg-primary/10 px-4 py-3 text-sm font-semibold text-primary">
            <Shield className="h-4 w-4 shrink-0" />
            <span className="flex-1">This group isn&apos;t owned yet — claim it to keep it in your account and get notifications.</span>
            <button
              onClick={handleClaim}
              disabled={claiming}
              className="flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white active:scale-95 disabled:opacity-60"
            >
              {claiming && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Claim
            </button>
          </div>
        )}

        {/* stat tiles */}
        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <StatTile icon={Coins} gradient="from-blue-400 to-blue-600" label={t('stats.total')} value={formatCompact(stats.total, group.baseCurrency)} pulseKey={String(Math.round(stats.total * 100))} />
          <StatTile icon={TrendingUp} gradient="from-green-400 to-emerald-600" label={t('stats.perPerson')} value={formatCompact(stats.perPerson, group.baseCurrency)} />
          <StatTile icon={Hash} gradient="from-purple-400 to-fuchsia-600" label={t('stats.expenses')} value={String(stats.count)} pulseKey={`n${stats.count}`} />
        </div>

        <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="mt-3 min-w-0"
          >
            {tab === 'expenses' && (
              <div className="space-y-3">
                {group.recurring && group.recurring.length > 0 && (
                  <div className="card-ios p-3">
                    <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-bold text-muted-foreground">
                      <Repeat className="h-3.5 w-3.5 text-primary" /> Recurring
                    </p>
                    {group.recurring.map((r) => (
                      <div key={r.id} className="flex items-center gap-3 rounded-2xl px-2 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[14px] font-semibold">{r.description}</p>
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            {formatCurrency(r.amount, r.currency)} · every {r.frequency} · next {shortAgo(new Date(r.nextDue))} from now due
                          </p>
                        </div>
                        <button
                          onClick={() => void handleDeleteRecurring(r.id)}
                          aria-label="Stop recurring"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-foreground/30 transition-all hover:text-destructive active:scale-90"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <ExpenseList
                  expenses={group.expenses}
                  groupMembers={group.members}
                  baseCurrency={group.baseCurrency}
                  onDeleteExpense={handleDeleteExpense}
                  onDuplicateExpense={handleDuplicateExpense}
                  onEditExpense={handleEditExpense}
                  canApprove={canManage}
                  onApprove={(id) => void handleApproveExpense(id)}
                  onExportPdf={handleExportPdf}
                  onTogglePin={(e) => void handleTogglePin(e)}
                  groupId={groupId}
                  groupName={group.name}
                />
              </div>
            )}

            {tab === 'balances' && (
              <div className="lg:grid lg:grid-cols-2 lg:gap-4">
                <BalancesPanel
                  balances={balances}
                  baseCurrency={group.baseCurrency}
                  onCopy={copySummary}
                  members={group.members}
                  recorded={group.settlements ?? []}
                  onRecordPayment={() => {
                    const debtor = balances.net.find((n) => n.amount < 0);
                    const creditor = balances.net.find((n) => n.amount > 0);
                    setSettleFrom(debtor?.member.id ?? group.members[0]?.id ?? '');
                    setSettleTo(creditor?.member.id ?? group.members[1]?.id ?? group.members[0]?.id ?? '');
                    setSettleAmount(debtor ? String(Math.round(Math.abs(debtor.amount) * 100) / 100) : '');
                    setSettleOpen(true);
                  }}
                  onNudge={nudge}
                  onDeleteSettlement={(id) => void handleDeleteSettlement(id)}
                  shareLink={shareLink}
                  onSettleAll={() => void handleSettleAll()}
                  fxDelta={fxDelta}
                  rounding={rounding}
                  requests={group.requests ?? []}
                  viewerMemberId={viewerMemberId}
                  onRequestMoney={() => {
                    setReqTo(group.members.find((m) => m.id !== viewerMemberId)?.id ?? '');
                    setRequestOpen(true);
                  }}
                  onResolveRequest={(id, action) => void handleResolveRequest(id, action)}
                  pots={group.pots ?? []}
                  canManagePots={canManage}
                  onCreatePot={() => setPotCreateOpen(true)}
                  onContributePot={(potId) => { setContributeFor(potId); setContribAmount(''); setContribNote(''); }}
                  onDeletePot={(potId) => void handleDeletePot(potId)}
                />
              </div>
            )}

            {tab === 'activity' && (
              <div className="card-ios p-4">
                <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
                  <History className="h-4 w-4 text-primary" /> Activity
                </h3>
                {activity.length === 0 ? (
                  <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nothing yet — actions in this group appear here.</p>
                ) : (
                  <ul className="space-y-1">
                    {activity.map((a) => {
                      const Icon =
                        a.action === 'expense.added' ? Receipt :
                        a.action === 'expense.deleted' ? Trash2 :
                        a.action === 'member.joined' ? UserPlus :
                        a.action === 'member.updated' ? Users :
                        a.action === 'settlement.recorded' ? HandCoins :
                        a.action === 'settlement.deleted' ? HandCoins :
                        a.action === 'recurring.created' ? Repeat :
                        a.action === 'recurring.deleted' ? Repeat : History;
                      return (
                        <li key={a.id} className="flex items-center gap-3 rounded-2xl px-2 py-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/60">
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold">
                              {a.actor && <span className="text-primary">{a.actor} </span>}
                              {a.action.replace(/\./g, ' ')}
                            </p>
                            {a.details && <p className="truncate text-[11px] text-muted-foreground tabular-nums">{a.details}</p>}
                          </div>
                          <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{shortAgo(new Date(a.createdAt))} ago</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}

            {tab === 'analytics' && (
              <ExpenseAnalytics
                expenses={group.expenses}
                groupMembers={group.members}
                baseCurrency={group.baseCurrency}
                viewerCurrency={(group.members.find((m) => m.id === viewerMemberId)?.preferredCurrency ?? group.baseCurrency) as CurrencyCode}
                settlements={group.settlements ?? []}
                budgets={group.budgets ?? {}}
                onSaveBudgets={async (budgets) => {
                  const res = await fetch(`/api/groups/${groupId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ budgets }),
                  });
                  if (gateAuth(res)) return;
                  if (res.ok) { toast.success('Budgets saved'); await fetchGroup(); }
                  else toast.error('Could not save budgets');
                }}
              />
            )}

            {tab === 'polls' && (
              <PollsPanel groupId={groupId} canManage={canManage} />
            )}

            {tab === 'members' && (
              <ManageMembers
                members={group.members}
                onMemberAdded={handleMemberAdded}
                groupId={groupId}
                viewerRole={viewerRole}
                onMemberUpdated={async () => { await fetchGroup(); }}
              />
            )}
          </motion.div>
        </AnimatePresence>

        {tab === 'expenses' && (
          <aside className="mt-4 hidden lg:mt-0 lg:block">
            <div className="sticky top-24">
              <p className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Balances</p>
              <BalancesPanel
                balances={balances}
                baseCurrency={group.baseCurrency}
                onCopy={copySummary}
                members={group.members}
                recorded={group.settlements ?? []}
                onRecordPayment={() => setSettleOpen(true)}
                onNudge={nudge}
                onDeleteSettlement={(id) => void handleDeleteSettlement(id)}
                shareLink={shareLink}
                requests={group.requests ?? []}
                viewerMemberId={viewerMemberId}
                onRequestMoney={() => {
                  setReqTo(group.members.find((m) => m.id !== viewerMemberId)?.id ?? '');
                  setRequestOpen(true);
                }}
                onResolveRequest={(id, action) => void handleResolveRequest(id, action)}
                pots={group.pots ?? []}
                canManagePots={canManage}
                onCreatePot={() => setPotCreateOpen(true)}
                onContributePot={(potId) => { setContributeFor(potId); setContribAmount(''); setContribNote(''); }}
                onDeletePot={(potId) => void handleDeletePot(potId)}
                onSettleAll={() => void handleSettleAll()}
                fxDelta={fxDelta}
                rounding={rounding}
              />
            </div>
          </aside>
        )}
        </div>

        {stats.latest && tab === 'expenses' && (
          <p className="mt-4 text-center text-xs text-muted-foreground">
            Last activity: {stats.latest.description} · {shortAgo(new Date(stats.latest.date))} ago
          </p>
        )}
      </main>

      {/* iOS bottom tab bar */}
      <TabBar items={TABS} value={tab} onChange={(t) => { haptic(8); setTab(t); }} />

      <BottomSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={initialExpense?.id ? t('editExpense') : t('addExpense')}
        description={`in ${group.name} · ${group.baseCurrency}`}
      >
        <ExpenseForm
          key={initialExpense ? `dup-${initialExpense.id ?? 'x'}-${sheetOpen}` : `new-${sheetOpen}`}
          groupId={groupId}
          groupMembers={group.members}
          baseCurrency={group.baseCurrency}
          onAddExpense={handleAddExpense}
          initial={initialExpense}
          existingExpenses={group.expenses}
          selfName={me?.name}
        />
      </BottomSheet>

      {/* record payment sheet */}
      <BottomSheet
        open={settleOpen}
        onOpenChange={setSettleOpen}
        title="Record payment"
        description={`in ${group.name} · amounts in ${group.baseCurrency}`}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4 pt-2">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">From (payer)</p>
              <select
                value={settleFrom}
                onChange={(e) => setSettleFrom(e.target.value)}
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-3 py-3 text-[15px] font-semibold outline-none dark:bg-white/[0.06]"
              >
                {group.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
            <div>
              <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">To (receiver)</p>
              <select
                value={settleTo}
                onChange={(e) => setSettleTo(e.target.value)}
                className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-3 py-3 text-[15px] font-semibold outline-none dark:bg-white/[0.06]"
              >
                {group.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">Amount ({group.baseCurrency})</p>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={settleAmount}
              onChange={(e) => setSettleAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
          </div>
          <input
            value={settleNote}
            onChange={(e) => setSettleNote(e.target.value)}
            placeholder="Note (optional)"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[15px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <button
            type="submit"
            disabled={settleBusy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
          >
            {settleBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <HandCoins className="h-5 w-5" />}
            Record payment
          </button>
        </form>
      </BottomSheet>

      {/* request money sheet */}
      <BottomSheet
        open={requestOpen}
        onOpenChange={setRequestOpen}
        title={t('requestMoney')}
        description={`in ${group.name} · amounts in ${group.baseCurrency}`}
      >
        <form onSubmit={handleCreateRequest} className="space-y-4 pt-2">
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">From (they pay you)</p>
            <select
              value={reqTo}
              onChange={(e) => setReqTo(e.target.value)}
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-3 py-3 text-[15px] font-semibold outline-none dark:bg-white/[0.06]"
            >
              {group.members.filter((m) => m.id !== viewerMemberId).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </div>
          <div>
            <p className="mb-1.5 px-1 text-[13px] font-semibold text-muted-foreground">Amount ({group.baseCurrency})</p>
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={reqAmount}
              onChange={(e) => setReqAmount(e.target.value)}
              placeholder="0.00"
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
          </div>
          <input
            value={reqNote}
            onChange={(e) => setReqNote(e.target.value)}
            placeholder="Note (optional)"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[15px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <button
            type="submit"
            disabled={reqBusy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
          >
            {reqBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <HandCoins className="h-5 w-5" />}
            Send request
          </button>
        </form>
      </BottomSheet>

      {/* new pot sheet */}
      <BottomSheet
        open={potCreateOpen}
        onOpenChange={setPotCreateOpen}
        title="New pot"
        description={`group savings goal · ${group.baseCurrency}`}
      >
        <form onSubmit={handleCreatePot} className="space-y-4 pt-2">
          <input
            value={potName}
            onChange={(e) => setPotName(e.target.value)}
            placeholder="Pot name — e.g. Villa deposit"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[15px] font-semibold outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={potTarget}
            onChange={(e) => setPotTarget(e.target.value)}
            placeholder={`Target amount (${group.baseCurrency})`}
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <button
            type="submit"
            disabled={potBusy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
          >
            {potBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <PiggyBank className="h-5 w-5" />}
            Create pot
          </button>
        </form>
      </BottomSheet>

      {/* contribute to pot sheet */}
      <BottomSheet
        open={!!contributeFor}
        onOpenChange={(o) => !o && setContributeFor(null)}
        title="Add to pot"
        description={`in ${group.name} · ${group.baseCurrency}`}
      >
        <form onSubmit={handleContribute} className="space-y-4 pt-2">
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={contribAmount}
            onChange={(e) => setContribAmount(e.target.value)}
            placeholder={`Amount (${group.baseCurrency})`}
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <input
            value={contribNote}
            onChange={(e) => setContribNote(e.target.value)}
            placeholder="Note (optional)"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[15px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <button
            type="submit"
            disabled={potBusy}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
          >
            {potBusy ? <Loader2 className="h-5 w-5 animate-spin" /> : <PiggyBank className="h-5 w-5" />}
            Add to pot
          </button>
        </form>
      </BottomSheet>

      {/* Google Sheets sync sheet */}
      <BottomSheet
        open={sheetsOpen}
        onOpenChange={setSheetsOpen}
        title="Google Sheets sync"
        description={`push ${group.name}'s expenses to a spreadsheet`}
      >
        <SheetsPanel groupId={groupId} />
      </BottomSheet>

      {/* invite QR sheet */}
      <BottomSheet
        open={qrOpen}
        onOpenChange={setQrOpen}
        title="Invite QR code"
        description="Scan to open this group"
      >
        <div className="flex flex-col items-center gap-4 py-4">
          <div className="rounded-3xl bg-white p-4 shadow-ios">
            <QRCodeSVG value={shareLink} size={220} level="M" includeMargin={false} />
          </div>
          {shareStats && (
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground">
              <Eye className="h-3.5 w-3.5" /> {shareStats.views} view{shareStats.views === 1 ? '' : 's'}
              {shareStats.lastViewedAt && <> · last {shortAgo(new Date(shareStats.lastViewedAt))} ago</>}
            </p>
          )}
          <p className="max-w-full truncate rounded-full bg-foreground/[0.06] px-4 py-2 text-xs font-semibold text-muted-foreground">
            {shareLink}
          </p>
          <button
            onClick={copyLink}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-3.5 text-[15px] font-bold text-white shadow-ios-lg active:scale-95"
          >
            <Share2 className="h-4 w-4" /> Copy invite link
          </button>
        </div>
      </BottomSheet>

      <Tour pageKey="group" />
    </div>
  );
}

function StatTile({
  icon, gradient, label, value, pulseKey,
}: {
  icon: typeof Coins; gradient: string; label: string; value: string; pulseKey?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="card-ios p-3 active:scale-[0.97] sm:p-3.5"
    >
      <IosIcon icon={icon} gradient={gradient} size={26} className="mb-2 sm:mb-2.5" />
      {/* key change = value changed → spring "ka-ching" pulse */}
      <motion.p
        key={pulseKey ?? value}
        initial={{ scale: 1.18 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 16 }}
        className="truncate text-sm font-extrabold tracking-tight tabular-nums sm:text-lg"
      >
        {value}
      </motion.p>
      <p className="text-[10px] font-medium text-muted-foreground sm:text-[11px]">{label}</p>
    </motion.div>
  );
}

export default ExpenseSplitterApp;
