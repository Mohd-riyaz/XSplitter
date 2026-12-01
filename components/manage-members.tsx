'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { UserPlus, Mail, Loader2, Users, Coins, Trash2, ShieldCheck } from 'lucide-react';
import type { Member, MemberRole } from '@/types';
import type { CurrencyCode } from '@/utils/currency';
import { FIAT_CURRENCIES, CRYPTO_CURRENCIES } from '@/utils/currency';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/liquid/avatar';
import { BottomSheet } from '@/components/liquid/bottom-sheet';

export function ManageMembers({
  members,
  onMemberAdded,
  onMemberUpdated,
  groupId,
  viewerRole,
}: {
  members: Member[];
  onMemberAdded: (member: Omit<Member, 'id'>) => Promise<void>;
  onMemberUpdated?: (member: Member) => Promise<void>;
  groupId?: string;
  viewerRole?: MemberRole | null;
}) {
  const canManage = viewerRole === 'owner' || viewerRole === 'admin';
  const [sheetOpen, setSheetOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editMember, setEditMember] = useState<Member | null>(null);
  const [editCurrency, setEditCurrency] = useState<CurrencyCode>('USD');
  const [editHandle, setEditHandle] = useState('');
  const [editSaving, setEditSaving] = useState(false);

  const quickCurrencies = (['USD', 'EUR', 'GBP', 'INR'] as CurrencyCode[]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await onMemberAdded({ name: name.trim(), email: email.trim(), preferredCurrency: currency });
      setName('');
      setEmail('');
      setSheetOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Users className="h-4 w-4 text-primary" /> {members.length} member{members.length === 1 ? '' : 's'}
        </h3>
        {canManage ? (
          <button
            onClick={() => setSheetOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white shadow-ios transition-transform active:scale-95"
          >
            <UserPlus className="h-4 w-4" /> Add member
          </button>
        ) : (
          <span className="text-xs font-semibold text-muted-foreground">Members can’t invite</span>
        )}
      </div>

      <div className="card-ios overflow-hidden">
        {members.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Avatar name="??" size={56} />
            <p className="mt-2 text-[15px] font-semibold">No members yet</p>
            <p className="text-sm text-muted-foreground">Invite your first person to start splitting.</p>
          </div>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {members.map((m, idx) => (
                <motion.li
                  key={m.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className={cn('flex items-center gap-3 px-4 py-3', idx > 0 && 'border-t border-foreground/[0.06]')}
                >
                  <Avatar name={m.name} size={40} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold tracking-tight">{m.name}</p>
                    <p className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                      <Mail className="h-3 w-3 shrink-0" /> {m.email}
                    </p>
                  </div>
                  {viewerRole === 'owner' && (m.role ?? 'member') !== 'owner' ? (
                    <select
                      value={m.role ?? 'member'}
                      onChange={async (e) => {
                        const role = e.target.value as MemberRole;
                        if (!groupId) return;
                        const res = await fetch(`/api/groups/${groupId}/members/${m.id}`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ role }),
                        });
                        if (res.ok) await onMemberUpdated?.(m);
                      }}
                      className={cn(
                        'rounded-full px-2.5 py-1 text-[11px] font-bold outline-none transition-all active:scale-95',
                        (m.role ?? 'member') === 'admin' ? 'bg-primary/15 text-primary' : 'bg-foreground/[0.06] text-foreground/60'
                      )}
                      title="Change role"
                    >
                      <option value="member">Member</option>
                      <option value="admin">Admin</option>
                    </select>
                  ) : (
                    <span className={cn(
                      'flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold',
                      (m.role ?? 'member') === 'owner' ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        : (m.role ?? 'member') === 'admin' ? 'bg-primary/15 text-primary'
                        : 'bg-foreground/[0.06] text-foreground/60'
                    )}>
                      {(m.role ?? 'member') === 'owner' && <ShieldCheck className="h-3 w-3" />}
                      {(m.role ?? 'member') === 'owner' ? 'Owner' : (m.role ?? 'member') === 'admin' ? 'Admin' : 'Member'}
                    </span>
                  )}
                  <button
                    onClick={() => {
                      setEditMember(m);
                      setEditCurrency(m.preferredCurrency);
                      setEditHandle(m.paymentHandle ?? '');
                    }}
                    title="Change display currency"
                    className="flex items-center gap-1 rounded-full bg-foreground/[0.06] px-2.5 py-1 text-[11px] font-bold text-foreground/60 transition-all active:scale-95"
                  >
                    <Coins className="h-3 w-3" /> {m.preferredCurrency}
                  </button>
                  {canManage && (m.role ?? 'member') !== 'owner' && (
                    <button
                      onClick={async () => {
                        if (!groupId) return;
                        if (!window.confirm(`Remove ${m.name} from this group?`)) return;
                        const res = await fetch(`/api/groups/${groupId}/members/${m.id}`, { method: 'DELETE' });
                        if (res.ok) await onMemberUpdated?.(m);
                      }}
                      aria-label={`Remove ${m.name}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full text-foreground/35 transition-all hover:text-red-500 active:scale-90"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </div>

      <BottomSheet open={sheetOpen} onOpenChange={setSheetOpen} title="Add member" description="They'll appear in the group instantly">
        <form onSubmit={handleSubmit} className="space-y-4 pt-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Full name"
            required
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email"
            required
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3.5 text-[17px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <div className="flex flex-wrap gap-1.5">
            {quickCurrencies.map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setCurrency(c)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95',
                  currency === c ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
                )}
              >
                {c}
              </button>
            ))}
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              className="rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold text-foreground/60 outline-none"
            >
              {[...Object.keys(FIAT_CURRENCIES), ...Object.keys(CRYPTO_CURRENCIES)]
                .filter((c) => !quickCurrencies.includes(c as CurrencyCode))
                .map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
            </select>
          </div>
          {error && <p className="rounded-xl bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform active:scale-95 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="h-5 w-5 animate-spin" /> : <UserPlus className="h-5 w-5" />}
            Add member
          </button>
        </form>
      </BottomSheet>

      {/* edit member currency sheet */}
      <BottomSheet
        open={!!editMember}
        onOpenChange={(o) => !o && setEditMember(null)}
        title={editMember ? `Edit ${editMember.name}` : 'Edit member'}
        description="Balances are shown in their currency; the handle powers Pay links"
      >
        <div className="space-y-4 pt-2">
          <input
            value={editHandle}
            onChange={(e) => setEditHandle(e.target.value)}
            placeholder="UPI / payment handle (e.g. name@okhdfc)"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[15px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['USD', 'EUR', 'GBP', 'INR'] as CurrencyCode[]).map((c) => (
              <button
                key={c}
                onClick={() => setEditCurrency(c)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95',
                  editCurrency === c ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
                )}
              >
                {c}
              </button>
            ))}
            <select
              value={editCurrency}
              onChange={(e) => setEditCurrency(e.target.value as CurrencyCode)}
              className="rounded-full bg-foreground/[0.06] px-3 py-1.5 text-xs font-bold text-foreground/60 outline-none"
            >
              {[...Object.keys(FIAT_CURRENCIES), ...Object.keys(CRYPTO_CURRENCIES)]
                .filter((c) => !['USD', 'EUR', 'GBP', 'INR'].includes(c))
                .map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
            </select>
          </div>
          <button
            onClick={async () => {
              if (!editMember || !groupId) { setEditMember(null); return; }
              setEditSaving(true);
              try {
                const res = await fetch(`/api/groups/${groupId}/members/${editMember.id}`, {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ preferredCurrency: editCurrency, paymentHandle: editHandle.trim() || null }),
                });
                const data = await res.json();
                if (!res.ok || !data.member) throw new Error(data.error || 'Failed');
                await onMemberUpdated?.(data.member);
                setEditMember(null);
              } catch {
                setEditMember(null);
              } finally {
                setEditSaving(false);
              }
            }}
            disabled={editSaving}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg active:scale-95 disabled:opacity-60"
          >
            {editSaving && <Loader2 className="h-5 w-5 animate-spin" />}
            Save — show in {editCurrency}
          </button>
        </div>
      </BottomSheet>
    </div>
  );
}
