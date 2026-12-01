'use client';

import { useMemo, useRef, useState } from 'react';
import { shortAgo } from '@/lib/time';
import { motion, AnimatePresence } from 'motion/react';
import {
  Search, ArrowUpDown, Trash2, Receipt, UtensilsCrossed, Car, Home, ShoppingBag, MessageSquare, Send, X,
  Clapperboard, ShoppingCart, Lightbulb, HeartPulse, GraduationCap, Plane, Briefcase,
  Gift, MoreHorizontal, Inbox, Download, Copy, FileDown, Repeat, Pencil, SlidersHorizontal, Check, Pin, Tag,
} from 'lucide-react';
import { haptic } from '@/lib/haptics';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';
import type { Expense, Member, ExpenseComment } from '@/types';
import type { CurrencyCode } from '@/utils/currency';
import { formatCurrency, formatCompact, expenseInBase } from '@/utils/currency';
import { cn } from '@/lib/utils';
import { BottomSheet } from '@/components/liquid/bottom-sheet';
import { SearchBar } from '@/components/liquid/search-bar';
import { IosIcon } from '@/components/liquid/ios-icon';
import { Avatar } from '@/components/liquid/avatar';

const CATEGORY_META: Record<string, { icon: typeof Receipt; gradient: string }> = {
  'Food & Drinks': { icon: UtensilsCrossed, gradient: 'from-orange-400 to-red-500' },
  Transportation: { icon: Car, gradient: 'from-blue-400 to-blue-600' },
  Accommodation: { icon: Home, gradient: 'from-green-400 to-emerald-600' },
  Shopping: { icon: ShoppingBag, gradient: 'from-pink-400 to-rose-500' },
  Entertainment: { icon: Clapperboard, gradient: 'from-purple-400 to-fuchsia-600' },
  Groceries: { icon: ShoppingCart, gradient: 'from-amber-400 to-orange-600' },
  Utilities: { icon: Lightbulb, gradient: 'from-yellow-400 to-amber-600' },
  Healthcare: { icon: HeartPulse, gradient: 'from-red-400 to-rose-600' },
  Education: { icon: GraduationCap, gradient: 'from-indigo-400 to-violet-600' },
  Travel: { icon: Plane, gradient: 'from-cyan-400 to-sky-600' },
  Business: { icon: Briefcase, gradient: 'from-slate-400 to-slate-600' },
  Gifts: { icon: Gift, gradient: 'from-pink-400 to-fuchsia-500' },
  Other: { icon: MoreHorizontal, gradient: 'from-gray-400 to-gray-600' },
};

export function categoryMeta(category: string) {
  return CATEGORY_META[category] ?? CATEGORY_META['Other'];
}

const SWIPE_THRESHOLD = 72;

/** Touch-swipe row: swipe left → destructive action, swipe right → secondary.
 *  Vertical scrolling is untouched (touch-action: pan-y + dy guard). */
function SwipeRow({
  canLeft, canRight, onSwipeLeft, onSwipeRight, children,
}: {
  canLeft?: boolean;
  canRight?: boolean;
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  children: React.ReactNode;
}) {
  const [dx, setDx] = useState(0);
  const [swiping, setSwiping] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const horizontal = useRef(false);

  return (
    <div className="relative overflow-hidden">
      {canLeft && (
        <div
          className="absolute inset-y-0 right-0 flex w-24 items-center justify-end bg-destructive pr-4 text-white transition-opacity"
          style={{ opacity: Math.min(1, Math.max(0, -dx) / SWIPE_THRESHOLD) }}
        >
          <Trash2 className="h-5 w-5" />
        </div>
      )}
      {canRight && (
        <div
          className="absolute inset-y-0 left-0 flex w-24 items-center bg-primary pl-4 text-white transition-opacity"
          style={{ opacity: Math.min(1, Math.max(0, dx) / SWIPE_THRESHOLD) }}
        >
          <Copy className="h-5 w-5" />
        </div>
      )}
      <div
        style={{ transform: `translateX(${dx}px)`, transition: swiping ? 'none' : 'transform 0.22s ease-out' }}
        className="relative bg-background"
        onTouchStart={(e) => {
          start.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          horizontal.current = false;
          setSwiping(true);
        }}
        onTouchMove={(e) => {
          if (!start.current) return;
          const ddx = e.touches[0].clientX - start.current.x;
          const ddy = e.touches[0].clientY - start.current.y;
          if (!horizontal.current) {
            if (Math.abs(ddx) > 10 && Math.abs(ddx) > Math.abs(ddy)) horizontal.current = true;
            else if (Math.abs(ddy) > 10) { start.current = null; return; }
          }
          if (horizontal.current) setDx(Math.max(-110, Math.min(110, ddx)));
        }}
        onTouchEnd={() => {
          if (horizontal.current) {
            if (dx <= -SWIPE_THRESHOLD && canLeft) onSwipeLeft?.();
            else if (dx >= SWIPE_THRESHOLD && canRight) onSwipeRight?.();
          }
          setDx(0);
          setSwiping(false);
          start.current = null;
          horizontal.current = false;
        }}
        onTouchCancel={() => { setDx(0); setSwiping(false); start.current = null; horizontal.current = false; }}
      >
        {children}
      </div>
    </div>
  );
}

export const ALL_CATEGORIES = Object.keys(CATEGORY_META);

export function ExpenseList({
  expenses,
  groupMembers,
  baseCurrency,
  onDeleteExpense,
  onDuplicateExpense,
  onEditExpense,
  canApprove = false,
  onApprove,
  onExportPdf,
  canDelete = true,
  onTogglePin,
  groupId: _groupId,
  groupName: _groupName,
}: {
  expenses: Expense[];
  groupMembers: Member[];
  baseCurrency: CurrencyCode;
  onDeleteExpense: (expenseId: string) => Promise<void>;
  canDelete?: boolean;
  onDuplicateExpense?: (expense: Expense) => void;
  onEditExpense?: (expense: Expense) => void;
  canApprove?: boolean;
  onApprove?: (expenseId: string) => void;
  onExportPdf?: () => void;
  onTogglePin?: (expense: Expense) => void;
  groupId: string;
  groupName: string;
}) {
  const [query, setQuery] = useState('');
  const [sortAsc, setSortAsc] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [detail, setDetail] = useState<Expense | null>(null);
  const [comments, setComments] = useState<ExpenseComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [viewer, setViewer] = useState<string | null>(null); // full-size receipt url
  const [showFilters, setShowFilters] = useState(false);
  const [fMember, setFMember] = useState('');
  const [fCategory, setFCategory] = useState('');
  const [fReceipt, setFReceipt] = useState(false);
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');
  const [fTag, setFTag] = useState('');

  const filtersActive = !!(fMember || fCategory || fReceipt || fFrom || fTo || fTag);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const e of expenses) for (const t of e.tags ?? []) set.add(t);
    return [...set].sort();
  }, [expenses]);

  const filtered = useMemo(() => {
    let list = expenses.filter((e) =>
      e.description.toLowerCase().includes(query.toLowerCase())
    );
    if (fMember) {
      list = list.filter((e) => {
        const payers = e.payers && Object.keys(e.payers).length ? Object.keys(e.payers) : [e.paidBy];
        return payers.includes(fMember) || (e.participants ?? []).includes(fMember);
      });
    }
    if (fCategory) list = list.filter((e) => e.category === fCategory);
    if (fReceipt) list = list.filter((e) => !!e.receiptUrl);
    if (fFrom) list = list.filter((e) => new Date(e.date) >= new Date(fFrom + 'T00:00:00Z'));
    if (fTo) list = list.filter((e) => new Date(e.date) <= new Date(fTo + 'T23:59:59Z'));
    if (fTag) list = list.filter((e) => (e.tags ?? []).includes(fTag));
    list = list.slice().sort((a, b) => {
      if (!!b.pinned !== !!a.pinned) return b.pinned ? 1 : -1; // pinned first
      const d = new Date(a.date).getTime() - new Date(b.date).getTime();
      return sortAsc ? d : -d;
    });
    return list;
  }, [expenses, query, sortAsc, fMember, fCategory, fReceipt, fFrom, fTo, fTag]);

  const total = useMemo(
    () => expenses.reduce((s, e) => s + expenseInBase(e, baseCurrency), 0),
    [expenses, baseCurrency]
  );

  const exportCsv = () => {
    const esc = (v: string) => `"${String(v).replace(/"/g, '""')}"`;
    const header = ['Description', 'Amount', 'Currency', `Amount (${baseCurrency})`, 'Category', 'Paid by', 'Date', 'Split method', 'Participants', 'Tags', 'Pinned'];
    const rows = expenses.map((e) => {
      const payer = groupMembers.find((m) => m.id === e.paidBy);
      const names = (e.participants ?? []).map((pid) => groupMembers.find((m) => m.id === pid)?.name ?? pid);
      return [
        esc(e.description),
        e.amount,
        e.currency,
        expenseInBase(e, baseCurrency).toFixed(2),
        esc(e.category),
        esc(payer?.name ?? e.paidBy),
        new Date(e.date).toISOString(),
        e.splitMethod,
        esc(names.join(', ')),
        esc((e.tags ?? []).map((t) => '#' + t).join(' ')),
        e.pinned ? 'pinned' : '',
      ].join(',');
    });
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${_groupName || 'group'}-expenses.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${expenses.length} expenses`);
  };

  const exportXlsx = () => {
    const rows = expenses.map((e) => {
      const payer = groupMembers.find((m) => m.id === e.paidBy);
      const names = (e.participants ?? []).map((pid) => groupMembers.find((m) => m.id === pid)?.name ?? pid);
      return {
        Description: e.description,
        Amount: e.amount,
        Currency: e.currency,
        [`Amount (${baseCurrency})`]: Number(expenseInBase(e, baseCurrency).toFixed(2)),
        Category: e.category,
        'Paid by': payer?.name ?? e.paidBy,
        Date: new Date(e.date).toISOString(),
        'Split method': e.splitMethod,
        Participants: names.join(', '),
        Tags: (e.tags ?? []).map((t) => '#' + t).join(' '),
        Pinned: e.pinned ? 'yes' : '',
        Receipt: e.receiptUrl ?? '',
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [30, 10, 8, 14, 16, 12, 20, 12, 24, 30].map((w) => ({ wch: w }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Expenses');
    XLSX.writeFile(wb, `${_groupName || 'group'}-expenses.xlsx`);
    toast.success(`Exported ${expenses.length} expenses to Excel`);
  };

  const openDetail = async (e: Expense) => {
    setDetail(e);
    setViewer(null);
    setCommentText('');
    try {
      const res = await fetch(`/api/groups/${_groupId}/expenses/${e.id}/comments`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setComments(data.comments ?? []);
      }
    } catch { setComments([]); }
  };

  const sendComment = async () => {
    if (!detail || !commentText.trim()) return;
    const res = await fetch(`/api/groups/${_groupId}/expenses/${detail.id}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: commentText.trim() }),
    });
    if (res.status === 401) { toast.error('Sign in required to comment'); return; }
    if (!res.ok) { toast.error('Could not post comment'); return; }
    const data = await res.json();
    setComments((prev) => [...prev, data.comment]);
    setCommentText('');
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <SearchBar value={query} onChange={setQuery} placeholder="Search expenses" className="flex-1" />
        <button
          onClick={() => setSortAsc((v) => !v)}
          aria-label="Toggle sort"
          className="glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-transform active:scale-90"
        >
          <ArrowUpDown className="h-4 w-4" />
        </button>
        <button
          onClick={() => setShowFilters((v) => !v)}
          aria-label="Filters"
          title="Filters"
          className={cn(
            'glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90',
            filtersActive ? 'text-primary' : 'text-foreground/70'
          )}
        >
          <SlidersHorizontal className="h-4 w-4" />
        </button>
        <button
          onClick={exportCsv}
          aria-label="Export CSV"
          title="Export CSV"
          className="glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-transform active:scale-90"
        >
          <Download className="h-4 w-4" />
        </button>
        <button
          onClick={exportXlsx}
          aria-label="Export Excel"
          title="Export Excel (.xlsx)"
          className="glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-transform active:scale-90"
        >
          <FileDown className="h-4 w-4" />
        </button>
        {onExportPdf && (
          <button
            onClick={onExportPdf}
            aria-label="Export PDF"
            title="Export PDF summary"
            className="glass-subtle flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground/70 transition-transform active:scale-90"
          >
            <FileDown className="h-4 w-4" />
          </button>
        )}
      </div>

      {showFilters && (
        <div className="card-ios flex flex-wrap items-center gap-2 p-3">
          <select
            value={fMember}
            onChange={(e) => setFMember(e.target.value)}
            className="rounded-full border border-border bg-foreground/[0.04] px-3 py-2 text-xs font-bold outline-none dark:bg-white/[0.06]"
          >
            <option value="">All members</option>
            {groupMembers.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <select
            value={fCategory}
            onChange={(e) => setFCategory(e.target.value)}
            className="rounded-full border border-border bg-foreground/[0.04] px-3 py-2 text-xs font-bold outline-none dark:bg-white/[0.06]"
          >
            <option value="">All categories</option>
            {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button
            onClick={() => setFReceipt((v) => !v)}
            className={cn(
              'flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition-all active:scale-95',
              fReceipt ? 'bg-primary text-white' : 'bg-foreground/[0.06] text-foreground/60'
            )}
          >
            <Receipt className="h-3.5 w-3.5" /> Receipt
          </button>
          <input
            type="date"
            value={fFrom}
            onChange={(e) => setFFrom(e.target.value)}
            aria-label="From date"
            className="rounded-full border border-border bg-foreground/[0.04] px-3 py-2 text-xs font-bold tabular-nums outline-none dark:bg-white/[0.06]"
          />
          <input
            type="date"
            value={fTo}
            onChange={(e) => setFTo(e.target.value)}
            aria-label="To date"
            className="rounded-full border border-border bg-foreground/[0.04] px-3 py-2 text-xs font-bold tabular-nums outline-none dark:bg-white/[0.06]"
          />
          {filtersActive && (
            <button
              onClick={() => { setFMember(''); setFCategory(''); setFReceipt(false); setFFrom(''); setFTo(''); setFTag(''); }}
              className="rounded-full px-3 py-2 text-xs font-bold text-primary active:scale-95"
            >
              Clear
            </button>
          )}
        </div>
      )}

      {allTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-1">
          <button
            onClick={() => setFTag('')}
            className={cn('flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95', !fTag ? 'bg-primary text-white' : 'bg-foreground/[0.06] text-foreground/60')}
          >
            <Tag className="h-3 w-3" /> All
          </button>
          {allTags.slice(0, 12).map((tag) => (
            <button
              key={tag}
              onClick={() => setFTag((v) => (v === tag ? '' : tag))}
              className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95', fTag === tag ? 'bg-primary text-white' : 'bg-foreground/[0.06] text-foreground/60')}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <div className="card-ios overflow-hidden">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <IosIcon icon={Inbox} gradient="from-gray-300 to-gray-500" size={56} />
            <p className="mt-2 text-[15px] font-semibold">No expenses yet</p>
            <p className="text-sm text-muted-foreground">
              {query ? 'Nothing matches your search.' : 'Tap the + button to add the first one.'}
            </p>
          </div>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {filtered.map((expense, idx) => {
                const payer = groupMembers.find((m) => m.id === expense.paidBy);
                const meta = categoryMeta(expense.category);
                return (
                  <motion.li
                    key={expense.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.2 }}
                    className={cn('group relative', idx > 0 && 'border-t border-foreground/[0.06]')}
                  >
                    <SwipeRow
                      canLeft={canDelete}
                      canRight={!!onDuplicateExpense}
                      onSwipeLeft={() => { haptic(18); if (canDelete) void onDeleteExpense(expense.id); }}
                      onSwipeRight={() => { haptic(12); onDuplicateExpense?.(expense); }}
                    >
                    <div
                      className="flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors hover:bg-foreground/[0.03] active:bg-foreground/[0.05]"
                      onClick={() => void openDetail(expense)}
                    >
                      <IosIcon icon={meta.icon} gradient={meta.gradient} size={38} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold tracking-tight">{expense.description}</p>
                        <div className="mt-0.5 flex items-center gap-1.5 overflow-hidden text-xs text-muted-foreground whitespace-nowrap">
                          {payer && <Avatar name={payer.name} size={16} />}
                          <span className="truncate">{payer?.name ?? 'Unknown'}</span>
                          <span className="shrink-0">·</span>
                          <span className="shrink-0 tabular-nums">{shortAgo(new Date(expense.date))}</span>
                          <span className="shrink-0">·</span>
                          <span className="truncate">{expense.category}</span>
                          {(expense.tags ?? []).slice(0, 3).map((tag) => (
                            <span key={tag} className="shrink-0 rounded-full bg-foreground/[0.07] px-1.5 py-px text-[9px] font-bold text-foreground/50">
                              #{tag}
                            </span>
                          ))}
                          {expense.status === 'pending' && (
                            <span className="shrink-0 rounded-full bg-amber-500/15 px-1.5 py-px text-[9px] font-bold text-amber-600 dark:text-amber-400">
                              pending approval
                            </span>
                          )}
                          {expense.splitMethod === 'items' && (
                            <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-px text-[9px] font-bold text-primary">
                              itemized
                            </span>
                          )}
                          {expense.recurringKey && (
                            <span className="flex shrink-0 items-center gap-0.5 rounded-full bg-primary/10 px-1.5 py-px text-[9px] font-bold text-primary">
                              <Repeat className="h-2.5 w-2.5" /> auto
                            </span>
                          )}
                          <span className="flex shrink-0 items-center gap-0.5 text-foreground/40">
                            <MessageSquare className="h-3 w-3" />
                          </span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {expense.receiptUrl && (
                          <button
                            onClick={(e) => { e.stopPropagation(); setViewer(expense.receiptUrl!); }}
                            aria-label="View receipt"
                            className="shrink-0 active:scale-90"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={expense.receiptUrl} alt="Receipt" className="h-9 w-9 rounded-lg object-cover ring-1 ring-foreground/10" />
                          </button>
                        )}
                        <div className="text-right">
                          <p className="text-[14px] font-bold tabular-nums tracking-tight whitespace-nowrap">
                            {formatCurrency(expense.amount, expense.currency)}
                          </p>
                          {expense.currency !== baseCurrency && (
                            <p className="text-[10px] font-medium text-muted-foreground tabular-nums whitespace-nowrap">
                              ≈ {formatCompact(expenseInBase(expense, baseCurrency), baseCurrency)}
                            </p>
                          )}
                        </div>
                        {expense.status === 'pending' && canApprove && onApprove && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onApprove(expense.id); }}
                            aria-label="Approve expense"
                            title="Approve"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-green-500 text-white transition-all active:scale-90"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {onTogglePin && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onTogglePin(expense); }}
                            aria-label={expense.pinned ? 'Unpin expense' : 'Pin expense'}
                            title={expense.pinned ? 'Unpin' : 'Pin to top'}
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all active:scale-90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100',
                              expense.pinned ? 'text-primary' : 'bg-foreground/[0.06] text-foreground/50'
                            )}
                          >
                            <Pin className={cn('h-4 w-4', expense.pinned && 'fill-current')} />
                          </button>
                        )}
                        {onEditExpense && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onEditExpense(expense); }}
                            aria-label="Edit expense"
                            title="Edit"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/50 transition-all active:scale-90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        {onDuplicateExpense && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onDuplicateExpense(expense); }}
                            aria-label="Duplicate expense"
                            title="Duplicate"
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/50 transition-all active:scale-90 opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                        )}
                        {canDelete && (
                        <button
                          onClick={() => (confirmId === expense.id ? onDeleteExpense(expense.id) : setConfirmId(expense.id))}
                          aria-label="Delete expense"
                          className={cn(
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all active:scale-90',
                            confirmId === expense.id
                              ? 'bg-destructive text-white'
                              : 'bg-foreground/[0.06] text-foreground/50 opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
                          )}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                        )}
                      </div>
                    </div>
                    </SwipeRow>
                  </motion.li>
                );
              })}
            </AnimatePresence>
          </ul>
        )}
      </div>

      {filtered.length > 0 && (
        <p className="px-2 text-right text-xs font-medium text-muted-foreground tabular-nums">
          {filtered.length} expense{filtered.length === 1 ? '' : 's'} · {formatCurrency(total, baseCurrency)} total
        </p>
      )}

      {/* expense detail: receipt + comments */}
      <BottomSheet
        open={!!detail}
        onOpenChange={(o) => !o && setDetail(null)}
        title={detail?.description ?? 'Expense'}
        description={detail ? `${formatCurrency(detail.amount, detail.currency)} · ${detail.category} · paid by ${groupMembers.find((m) => m.id === detail.paidBy)?.name ?? '—'}` : ''}
      >
        <div className="space-y-4 pt-2">
          {detail?.receiptUrl && (
            <button onClick={() => setViewer(detail.receiptUrl ?? null)} className="block w-full active:scale-[0.99]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={detail.receiptUrl} alt="Receipt" className="max-h-56 w-full rounded-2xl object-contain ring-1 ring-foreground/10" />
            </button>
          )}

          {detail && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-foreground/[0.04] px-4 py-2.5">
              <div className="min-w-0 text-[13px] text-muted-foreground">
                <span className="font-semibold text-foreground">{detail.splitMethod}</span> split among {detail.participants?.length ?? groupMembers.length}
                {detail.payers && Object.keys(detail.payers).length > 1 && (
                  <span> · {Object.keys(detail.payers).length} payers</span>
                )}
              </div>
              {onEditExpense && (
                <button
                  onClick={() => { const d = detail; setDetail(null); onEditExpense(d); }}
                  className="flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-3.5 py-2 text-xs font-bold text-white active:scale-95"
                >
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
              )}
            </div>
          )}

          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground">
              <MessageSquare className="h-3.5 w-3.5" /> Comments {comments.length > 0 && `(${comments.length})`}
            </p>
            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
              {comments.length === 0 && (
                <p className="py-2 text-sm text-muted-foreground">No comments yet — e.g. “split the dessert 3 ways”.</p>
              )}
              {comments.map((c) => (
                <div key={c.id} className="rounded-2xl bg-foreground/[0.04] px-3.5 py-2.5">
                  <p className="text-[11px] font-bold text-primary">{c.author} · {shortAgo(new Date(c.createdAt))} ago</p>
                  <p className="mt-0.5 text-sm whitespace-pre-wrap">
                    {c.text.split(/(@[\p{L}][\p{L}\p{N}'.-]{1,30})/u).map((part, i) =>
                      part.startsWith('@') ? (
                        <span key={i} className="font-bold text-primary">{part}</span>
                      ) : (
                        <span key={i}>{part}</span>
                      )
                    )}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center gap-2">
              <input
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void sendComment(); }}
                placeholder="Add a comment…"
                className="flex-1 rounded-full border border-border bg-foreground/[0.04] px-4 py-2.5 text-sm outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
              <button
                onClick={() => void sendComment()}
                aria-label="Send comment"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-white active:scale-90"
              >
                <Send className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </BottomSheet>

      {/* full-size receipt viewer */}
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
    </div>
  );
}
