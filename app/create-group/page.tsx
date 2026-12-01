'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { toast } from 'sonner';
import {
  ChevronLeft, ChevronRight, Plane, Home, Briefcase, PartyPopper, Tag, Loader2, Check, Coins, Users,
} from 'lucide-react';
import { Navbar } from '@/components/navbar';
import { StatusBar } from '@/components/liquid/status-bar';
import { IosIcon } from '@/components/liquid/ios-icon';
import { BottomSheet } from '@/components/liquid/bottom-sheet';
import { SearchBar } from '@/components/liquid/search-bar';
import { FIAT_CURRENCIES, CRYPTO_CURRENCIES, getCurrencyName, type CurrencyCode } from '@/utils/currency';
import { ImportSplitwiseButton } from '@/components/import-splitwise';
import { cn } from '@/lib/utils';

const GROUP_TYPES = [
  { id: 'trip', name: 'Trip', icon: Plane, gradient: 'from-blue-400 to-blue-600' },
  { id: 'household', name: 'Home', icon: Home, gradient: 'from-green-400 to-emerald-600' },
  { id: 'project', name: 'Project', icon: Briefcase, gradient: 'from-purple-400 to-fuchsia-600' },
  { id: 'event', name: 'Event', icon: PartyPopper, gradient: 'from-pink-400 to-rose-500' },
  { id: 'other', name: 'Other', icon: Tag, gradient: 'from-orange-400 to-amber-600' },
] as const;

type GroupType = (typeof GROUP_TYPES)[number]['id'];

const TEMPLATES = [
  { id: 'trip', label: 'Trip', type: 'trip' as GroupType, description: 'Flights, stay, food & activities', budget: 50000, currency: 'INR' as CurrencyCode },
  { id: 'home', label: 'Roommates', type: 'household' as GroupType, description: 'Rent, groceries, utilities', budget: 30000, currency: 'INR' as CurrencyCode },
  { id: 'lunch', label: 'Office lunch', type: 'other' as GroupType, description: 'Team lunches & coffee runs', budget: 5000, currency: 'INR' as CurrencyCode },
  { id: 'event', label: 'Event', type: 'event' as GroupType, description: 'Party, gifts & shared costs', budget: 10000, currency: 'INR' as CurrencyCode },
] as const;

export default function CreateGroupPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<GroupType>('trip');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [currencySheetOpen, setCurrencySheetOpen] = useState(false);
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeType = GROUP_TYPES.find((t) => t.id === type)!;

  const allCurrencies = useMemo(() => {
    const fiat: { code: CurrencyCode; kind: 'Fiat' | 'Crypto' }[] = (Object.keys(FIAT_CURRENCIES) as CurrencyCode[]).map((c) => ({ code: c, kind: 'Fiat' }));
    const crypto: { code: CurrencyCode; kind: 'Fiat' | 'Crypto' }[] = (Object.keys(CRYPTO_CURRENCIES) as CurrencyCode[]).map((c) => ({ code: c, kind: 'Crypto' }));
    return [...fiat, ...crypto];
  }, []);
  const filteredCurrencies = allCurrencies.filter(
    (c) =>
      c.code.toLowerCase().includes(currencyQuery.toLowerCase()) ||
      getCurrencyName(c.code).toLowerCase().includes(currencyQuery.toLowerCase())
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Give your group a name');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/groups/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), description, baseCurrency: currency, members: [], icon: type }),
      });
      const data = await res.json();
      if (res.status === 401) {
        toast.error('Sign in required to create a group');
        router.push('/login?next=' + encodeURIComponent('/create-group'));
        return;
      }
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to create group');
      toast.success('Group created');
      router.push(`/groups/${data.data._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create group');
      toast.error('Could not create the group');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-dvh pb-10">
      <StatusBar />
      <Navbar />

      <main className="mx-auto max-w-5xl px-5 pt-[calc(env(safe-area-inset-top)+8.75rem)] sm:pt-32">
        {/* nav row + large title */}
        <div className="flex items-center">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-0.5 text-[17px] font-medium text-primary active:scale-95"
          >
            <ChevronLeft className="h-6 w-6" strokeWidth={2.5} />
            Back
          </button>
        </div>
        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="mt-2 text-[34px] font-extrabold tracking-tight sm:text-[44px]"
        >
          New group
        </motion.h1>

        {/* compact live preview chip — phones only (desktop has the big aside) */}
        <div className="mt-4 flex items-center gap-3 rounded-2xl bg-foreground/[0.04] px-4 py-3 lg:hidden">
          <IosIcon icon={activeType.icon} gradient={activeType.gradient} size={34} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold">{name.trim() || <span className="font-medium text-foreground/35">Untitled group</span>}</p>
            <p className="text-xs font-medium text-muted-foreground">Base currency {currency}</p>
          </div>
          <span className="rounded-full bg-foreground/[0.06] px-2.5 py-1 text-[11px] font-bold text-foreground/60">{activeType.name}</span>
        </div>

        <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,480px)_1fr] lg:gap-12">
        <form onSubmit={handleCreate} className="space-y-6">
          {/* quick templates */}
          <div className="flex flex-wrap gap-2">
            {TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setType(t.type);
                  if (!description.trim()) setDescription(t.description);
                }}
                className="rounded-full border border-dashed border-foreground/15 bg-foreground/[0.03] px-3.5 py-2 text-xs font-bold text-foreground/70 active:scale-95"
              >
                {t.label}
              </button>
            ))}
          </div>
          {/* type picker */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Vibe</p>
            <div className="card-ios p-2.5 sm:p-3">
            <div className="grid grid-cols-5 gap-1">
              {GROUP_TYPES.map((t) => {
                const active = t.id === type;
                return (
                  <button
                    type="button"
                    key={t.id}
                    onClick={() => setType(t.id)}
                    aria-pressed={active}
                    className={cn(
                      'flex min-w-0 flex-col items-center gap-1 rounded-2xl px-1 py-2.5 transition-all active:scale-95 sm:gap-1.5 sm:py-3',
                      active ? 'bg-primary/10 ring-1 ring-primary/40' : 'hover:bg-foreground/[0.04]'
                    )}
                  >
                    <IosIcon icon={t.icon} gradient={t.gradient} size={36} />
                    <span className={cn('truncate text-[10px] font-semibold sm:text-[11px]', active ? 'text-primary' : 'text-muted-foreground')}>
                      {t.name}
                    </span>
                  </button>
                );
              })}
            </div>
            </div>
          </motion.section>

          {/* details — iOS grouped rows */}
          <motion.section
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Details</p>
            <div className="card-ios overflow-hidden">
            <div className="flex items-center gap-3 border-b border-foreground/[0.06] px-4 py-3 transition-colors focus-within:bg-foreground/[0.03]">
              <IosIcon icon={activeType.icon} gradient={activeType.gradient} size={34} />
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Group name"
                maxLength={60}
                autoFocus
                className="w-full bg-transparent text-[17px] font-medium outline-none placeholder:text-foreground/35"
              />
            </div>
            <div className="border-b border-foreground/[0.06] px-4 py-3 transition-colors focus-within:bg-foreground/[0.03]">
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Description (optional)"
                rows={2}
                className="w-full resize-none bg-transparent text-[15px] outline-none placeholder:text-foreground/35"
              />
            </div>
            <button
              type="button"
              onClick={() => setCurrencySheetOpen(true)}
              className="flex w-full items-center gap-3 px-4 py-3.5 transition-colors active:bg-foreground/[0.04]"
            >
              <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[10px] bg-gradient-to-b from-amber-400 to-orange-600 text-white">
                <Coins className="h-[18px] w-[18px]" />
              </span>
              <span className="flex-1 text-left text-[17px] font-medium">Currency</span>
              <span className="text-[17px] font-semibold text-muted-foreground">{currency}</span>
              <ChevronRight className="h-5 w-5 text-foreground/30" />
            </button>
            </div>
          </motion.section>

          {error && (
            <p className="rounded-2xl bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">{error}</p>
          )}

          <motion.button
            type="submit"
            disabled={loading}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform hover:scale-[1.01] active:scale-95 disabled:opacity-60"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" /> Creating…
              </>
            ) : (
              'Create group'
            )}
          </motion.button>
        </form>

        {/* live preview — desktop only, fills the wide layout */}
        <aside className="hidden lg:block">
          <div className="sticky top-32">
            <p className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-muted-foreground">Preview</p>
            <div className="card-ios p-6">
              <IosIcon icon={activeType.icon} gradient={activeType.gradient} size={64} />
              <p className="mt-4 truncate text-[24px] font-bold tracking-tight">
                {name.trim() || <span className="text-foreground/30">Untitled group</span>}
              </p>
              {description.trim() && (
                <p className="mt-1 line-clamp-2 text-[15px] text-muted-foreground">{description.trim()}</p>
              )}
              <div className="mt-4 flex items-center gap-2 border-t border-foreground/[0.06] pt-4 text-[15px]">
                <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-gradient-to-b from-amber-400 to-orange-600 text-white">
                  <Coins className="h-4 w-4" />
                </span>
                <span className="font-medium">Base currency</span>
                <span className="ml-auto font-bold tabular-nums">{currency}</span>
              </div>
              <div className="mt-2 flex items-center gap-2 text-[15px] text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>1 member — invite people with a link from the group</span>
              </div>
            </div>
            <p className="mt-3 px-1 text-[13px] text-muted-foreground">
              This is how your group will look once it’s created.
            </p>
          </div>
        </aside>
        </div>
        <div className="mt-8 flex flex-col items-center gap-2 border-t border-foreground/[0.07] pt-6 pb-[env(safe-area-inset-bottom)]">
          <p className="text-xs font-semibold text-muted-foreground">Moving from Splitwise?</p>
          <ImportSplitwiseButton className="w-full sm:w-auto" />
          <a
            href="/sample-splitwise.csv"
            download
            className="text-xs font-bold text-primary active:scale-95"
          >
            No file handy? Download a sample CSV
          </a>
        </div>
      </main>

      {/* currency picker sheet */}
      <BottomSheet
        open={currencySheetOpen}
        onOpenChange={setCurrencySheetOpen}
        title="Base currency"
        description="Amounts in this group are totaled in this currency"
      >
        <div className="space-y-3 pt-1">
          <SearchBar value={currencyQuery} onChange={setCurrencyQuery} placeholder="Search currency" />
          <div className="card-ios max-h-72 overflow-y-auto">
            {filteredCurrencies.map((c, idx) => {
              const active = c.code === currency;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    setCurrency(c.code);
                    setCurrencySheetOpen(false);
                    setCurrencyQuery('');
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 px-4 py-3 active:bg-foreground/[0.04]',
                    idx > 0 && 'border-t border-foreground/[0.06]'
                  )}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/[0.07] text-[11px] font-bold text-foreground/70">
                    {c.code.slice(0, 2)}
                  </span>
                  <span className="flex-1 text-left">
                    <span className="block text-[15px] font-semibold">{c.code}</span>
                    <span className="block text-xs text-muted-foreground">
                      {getCurrencyName(c.code)} · {c.kind}
                    </span>
                  </span>
                  {active && <Check className="h-5 w-5 text-primary" strokeWidth={3} />}
                </button>
              );
            })}
            {filteredCurrencies.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-muted-foreground">No currencies match.</p>
            )}
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
