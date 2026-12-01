'use client';

import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Loader2, CalendarDays, Users, Split, Coins, Repeat, Check, ImagePlus, X, Plus, Trash2, MessageSquareText, Mic, MicOff, Tag, TriangleAlert } from 'lucide-react';
import type { Member, Expense, RecurringFrequency, SplitMethod, ExpenseItem } from '@/types';
import type { CurrencyCode } from '@/utils/currency';
import { FIAT_CURRENCIES, CRYPTO_CURRENCIES, formatCurrency, convertAmount } from '@/utils/currency';
import { ocrImage } from '@/lib/ocr';
import { parseSms } from '@/lib/sms';
import { parseVoiceCommand } from '@/lib/voice';
import { cn } from '@/lib/utils';
import { Avatar } from '@/components/liquid/avatar';
import { categoryMeta } from './expense-list';

const EXPENSE_CATEGORIES = [
  'Food & Drinks', 'Transportation', 'Accommodation', 'Shopping', 'Entertainment',
  'Groceries', 'Utilities', 'Healthcare', 'Education', 'Travel', 'Business', 'Gifts', 'Other',
] as const;

const REPEAT_OPTIONS: { id: RecurringFrequency | 'none'; label: string }[] = [
  { id: 'none', label: 'Once' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'yearly', label: 'Yearly' },
];

export function ExpenseForm({
  groupMembers,
  onAddExpense,
  baseCurrency,
  initial,
  groupId,
  existingExpenses = [],
  selfName,
}: {
  groupId: string;
  groupMembers: Member[];
  onAddExpense: (expense: Omit<Expense, 'id'> & { id?: string }, repeat?: RecurringFrequency | 'none') => Promise<Expense | null | void>;
  baseCurrency: CurrencyCode;
  initial?: Partial<Expense>;
  /** for duplicate detection */
  existingExpenses?: Expense[];
  /** signed-in user's display name — "paid by me" in voice maps here */
  selfName?: string;
}) {
  const [description, setDescription] = useState(initial?.description ?? '');
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : '');
  const [currency, setCurrency] = useState<CurrencyCode>(initial?.currency ?? baseCurrency);
  const [paidBy, setPaidBy] = useState<string>(initial?.paidBy ?? groupMembers[0]?.id ?? '');
  const [category, setCategory] = useState<string>(initial?.category ?? 'Food & Drinks');
  const [splitMethod, setSplitMethod] = useState<SplitMethod>(initial?.splitMethod ?? 'equal');
  const [participants, setParticipants] = useState<string[]>(initial?.participants ?? groupMembers.map((m) => m.id));
  const [customSplit, setCustomSplit] = useState<Record<string, number>>(initial?.customSplit ?? {});
  const [splitShares, setSplitShares] = useState<Record<string, number>>(initial?.splitShares ?? {});
  const [items, setItems] = useState<ExpenseItem[]>(
    initial?.items?.length ? initial.items : [{ name: '', amount: 0, assignedTo: [] }]
  );
  const [repeat, setRepeat] = useState<RecurringFrequency | 'none'>('none');
  const [excludePayer, setExcludePayer] = useState<boolean>(initial?.excludePayer ?? false);
  const [date, setDate] = useState(() =>
    initial?.date ? new Date(initial.date).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10)
  );
  const [submitting, setSubmitting] = useState(false);
  const [showAllCurrencies, setShowAllCurrencies] = useState(false);
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [ocrBusy, setOcrBusy] = useState(false);
  const [smsOpen, setSmsOpen] = useState(false);
  const [smsText, setSmsText] = useState('');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [voiceOn, setVoiceOn] = useState(false);
  const [voiceHint, setVoiceHint] = useState('');
  const recogRef = useRef<{ stop: () => void } | null>(null);
  const [dupWarning, setDupWarning] = useState<string | null>(null);
  const receiptRef = useRef<HTMLInputElement | null>(null);
  const [multiPayer, setMultiPayer] = useState<boolean>(!!initial?.payers && Object.keys(initial.payers).length > 0);
  const [payerAmounts, setPayerAmounts] = useState<Record<string, string>>(() => {
    const init: Record<string, string> = {};
    if (initial?.payers) for (const [k, v] of Object.entries(initial.payers)) init[k] = String(v);
    return init;
  });

  const editing = !!initial?.id;
  const [tipPct, setTipPct] = useState<number>(0);
  const shareOf = (id: string) => splitShares[id] ?? 1;
  const totalShares = Math.max(0.0001, participants.reduce((s, id) => s + (participants.includes(id) ? shareOf(id) : 0), 0));

  const payersRecord = useMemo(() => {
    if (!multiPayer) return null;
    const rec: Record<string, number> = {};
    for (const [id, v] of Object.entries(payerAmounts)) {
      const n = parseFloat(v);
      if (Number.isFinite(n) && n > 0) rec[id] = Math.round(n * 100) / 100;
    }
    return Object.keys(rec).length > 0 ? rec : null;
  }, [multiPayer, payerAmounts]);

  const baseAmount = multiPayer
    ? Object.values(payersRecord ?? {}).reduce((s, v) => s + v, 0)
    : parseFloat(amount) || 0;
  const effectiveAmount = Math.round(baseAmount * (1 + tipPct / 100) * 100) / 100;
  const previewAmount = effectiveAmount;
  const effectivePaidBy = multiPayer && payersRecord
    ? Object.entries(payersRecord).sort((a, b) => b[1] - a[1])[0][0]
    : paidBy;

  const allCurrencies = useMemo(
    () => [...Object.keys(FIAT_CURRENCIES), ...Object.keys(CRYPTO_CURRENCIES)] as CurrencyCode[],
    []
  );
  const quickCurrencies = (['USD', 'EUR', 'GBP', 'INR', baseCurrency] as CurrencyCode[]).filter(
    (v, i, a) => a.indexOf(v) === i
  );

  const toggleParticipant = (id: string) => {
    setParticipants((prev) => (prev.includes(id) ? prev.filter((p) => p !== id) : [...prev, id]));
  };

  const toggleVoice = () => {
    if (voiceOn) {
      recogRef.current?.stop();
      recogRef.current = null;
      setVoiceOn(false);
      return;
    }
    type SRResult = { transcript: string };
    type SRInstance = {
      lang: string; interimResults: boolean; maxAlternatives: number;
      onresult: ((ev: { results: SRResult[][] }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void; stop: () => void;
    };
    type SRConstructor = new () => SRInstance;
    const w = typeof window !== 'undefined' ? (window as unknown as { SpeechRecognition?: SRConstructor; webkitSpeechRecognition?: SRConstructor }) : {};
    const SR = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SR) {
      toast.error('Voice input is not supported in this browser');
      return;
    }
    try {
      const recog = new SR();
      recog.lang = 'en-IN';
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript ?? '';
        if (!transcript.trim()) return;
        const parsed = parseVoiceCommand(transcript, groupMembers.map((m) => m.name));
        const applied: string[] = [];
        if (parsed.amount && !multiPayer) { setAmount(String(parsed.amount)); applied.push(`${parsed.currency ?? currency} ${parsed.amount}`); }
        if (parsed.currency) setCurrency(parsed.currency as CurrencyCode);
        if (parsed.paidByName) {
          const self = (selfName ?? '').toLowerCase();
          const target = /^(me|my|i)$/i.test(parsed.paidByName) && self
            ? groupMembers.find((m) => m.name.toLowerCase() === self)
            : groupMembers.find((m) => m.name.toLowerCase() === parsed.paidByName!.toLowerCase())
              ?? groupMembers.find((m) => m.name.toLowerCase().startsWith(parsed.paidByName!.toLowerCase().split(' ')[0]));
          if (target) { setPaidBy(target.id); applied.push(`paid by ${target.name}`); }
        }
        if (parsed.description && !description.trim()) { setDescription(parsed.description); applied.push(`“${parsed.description}”`); }
        if (applied.length) toast.success(`Voice — filled ${applied.join(' · ')}`);
        else toast.message(`Heard: “${transcript}” — couldn't parse an amount`);
      };
      recog.onerror = () => { setVoiceOn(false); recogRef.current = null; };
      recog.onend = () => { setVoiceOn(false); recogRef.current = null; };
      recogRef.current = recog;
      setVoiceOn(true);
      setVoiceHint('Listening… say e.g. “500 rupees dinner paid by me”');
      recog.start();
    } catch {
      toast.error('Could not start voice input');
    }
  };

  /** same day + same amount (±1%) + similar description → likely duplicate */
  const findDuplicate = () => {
    const amt = effectiveAmount;
    if (!amt || !description.trim()) return null;
    const day = date;
    const desc = description.trim().toLowerCase();
    return existingExpenses.find((ex) => {
      if (ex.status === 'pending') return false;
      const sameDay = new Date(ex.date).toISOString().slice(0, 10) === day;
      const sameAmount = Math.abs(ex.amount - amt) / Math.max(amt, 1) < 0.01 && ex.currency === currency;
      const a = desc.replace(/[^a-z0-9]/g, '');
      const b = ex.description.toLowerCase().replace(/[^a-z0-9]/g, '');
      const similar = (a.length >= 4 && b.includes(a.slice(0, 6))) || (b.length >= 4 && a.includes(b.slice(0, 6)));
      return sameDay && sameAmount && similar;
    }) ?? null;
  };

  const handleSubmit = async (e?: React.FormEvent, force = false) => {
    e?.preventDefault();
    const numericAmount = effectiveAmount;
    if (!description.trim() || !numericAmount || numericAmount <= 0) {
      toast.error('Add a description and a valid amount');
      return;
    }
    if (!effectivePaidBy) {
      toast.error('Pick who paid');
      return;
    }
    if (participants.length === 0) {
      toast.error('Select at least one participant');
      return;
    }
    if (!editing && !force) {
      const dup = findDuplicate();
      if (dup) {
        setDupWarning(`Looks like “${dup.description}” (${formatCurrency(dup.amount, dup.currency as CurrencyCode)}) was already added today. Add anyway?`);
        return;
      }
    }

    setSubmitting(true);
    try {
      // snapshot fx rate (expense currency → group base) with the live client rates
      let fxRate: number | null = null;
      try {
        fxRate = currency === baseCurrency ? 1 : convertAmount(1, currency, baseCurrency);
      } catch { fxRate = null; }
      const created = await onAddExpense(
        {
          id: initial?.id,
          description: description.trim(),
          amount: Math.round(numericAmount * 100) / 100,
          currency,
          paidBy: effectivePaidBy,
          payers: payersRecord,
          fxRate,
          category,
          splitMethod,
          customSplit: splitMethod === 'custom' ? customSplit : undefined,
          splitShares: splitMethod === 'shares' ? Object.fromEntries(participants.map((id) => [id, shareOf(id)])) : undefined,
          items: splitMethod === 'items' ? items.filter((i) => i.amount > 0).map((i) => ({ name: i.name || 'Item', amount: i.amount, assignedTo: i.assignedTo.length ? i.assignedTo : participants })) : undefined,
          date: new Date(date).toISOString(),
          participants,
          excludePayer,
          tags,
        },
        editing ? 'none' : repeat
      );
      if (!editing) {
        setDescription('');
        setAmount('');
        setPayerAmounts({});
        setMultiPayer(false);
        setTags([]);
        setTagInput('');
      }
      setDupWarning(null);
      if (receiptFile && created?.id) {
        try {
          const fd = new FormData();
          fd.append('file', receiptFile);
          const up = await fetch(`/api/groups/${groupId}/expenses/${created.id}/receipt`, { method: 'POST', body: fd });
          if (up.ok) toast.success('Receipt attached');
        } catch { toast.error('Receipt upload failed — expense saved without it'); }
      }
      setReceiptFile(null);
      setReceiptPreview(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to add expense');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* big amount field — Apple Wallet style */}
      <div className="pt-2 text-center">
        <div className="flex items-center justify-center gap-1">
          <span className="text-3xl font-bold text-muted-foreground">{currency}</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={multiPayer ? (effectiveAmount ? String(Math.round(effectiveAmount * 100) / 100) : '') : amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            readOnly={multiPayer}
            className={cn(
              'w-44 bg-transparent text-center text-5xl font-extrabold tracking-tight tabular-nums outline-none placeholder:text-foreground/20',
              multiPayer && 'text-foreground/70'
            )}
          />
        </div>
        {multiPayer && (
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            Total = sum of payer amounts below
          </p>
        )}
      </div>

      {/* tip calculator (single-payer only) */}
      {!multiPayer && baseAmount > 0 && (
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 px-1 text-[13px] font-semibold text-muted-foreground">
            Tip {tipPct > 0 && <span className="text-primary">+{tipPct}% → {formatCurrency(effectiveAmount, currency)}</span>}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {[0, 10, 12.5, 15, 18, 20].map((t) => (
              <button
                type="button"
                key={t}
                onClick={() => setTipPct(t)}
                className={cn(
                  'rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95',
                  tipPct === t ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
                )}
              >
                {t === 0 ? 'No tip' : `${t}%`}
              </button>
            ))}
            <input
              type="number"
              inputMode="decimal"
              min="0"
              max="100"
              value={tipPct > 0 && ![0, 10, 12.5, 15, 18, 20].includes(tipPct) ? String(tipPct) : ''}
              onChange={(e) => setTipPct(Math.min(100, parseFloat(e.target.value) || 0))}
              placeholder="Custom %"
              className="w-20 rounded-full border border-border bg-foreground/[0.04] px-3 py-1.5 text-xs font-bold tabular-nums outline-none dark:bg-white/[0.06]"
            />
          </div>
        </div>
      )}

      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="What was this for?"
        className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[17px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
      />

      {/* receipt photo */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => receiptRef.current?.click()}
          className="flex items-center gap-2 rounded-full bg-foreground/[0.06] px-4 py-2.5 text-[13px] font-bold active:scale-95"
        >
          {ocrBusy ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <ImagePlus className="h-4 w-4 text-primary" />}
          {ocrBusy ? 'Reading receipt…' : receiptFile ? 'Change photo' : 'Add receipt photo'}
        </button>
        {receiptPreview && (
          <div className="relative">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={receiptPreview} alt="Receipt preview" className="h-12 w-12 rounded-xl object-cover ring-1 ring-foreground/10" />
            <button
              type="button"
              aria-label="Remove photo"
              onClick={() => { setReceiptFile(null); setReceiptPreview(null); }}
              className="absolute -top-1.5 -right-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSmsOpen((v) => !v)}
          className={cn(
            'flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-bold active:scale-95',
            smsOpen ? 'glass-strong shadow-ios ring-1 ring-primary/40' : 'bg-foreground/[0.06]'
          )}
        >
          <MessageSquareText className="h-4 w-4 text-primary" />
          Paste SMS
        </button>
        <button
          type="button"
          onClick={toggleVoice}
          aria-label={voiceOn ? 'Stop voice input' : 'Add by voice'}
          title="Add by voice"
          className={cn(
            'flex items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-bold active:scale-95',
            voiceOn ? 'bg-red-500 text-white shadow-ios' : 'bg-foreground/[0.06]'
          )}
        >
          {voiceOn ? <MicOff className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4 text-primary" />}
          {voiceOn ? 'Listening…' : 'Voice'}
        </button>
        <input
          ref={receiptRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            if (f.size > 8 * 1024 * 1024) { toast.error('Image too large (max 8 MB)'); return; }
            setReceiptFile(f);
            const reader = new FileReader();
            reader.onload = () => setReceiptPreview(String(reader.result));
            reader.readAsDataURL(f);
            // OCR: best-effort autofill of amount / date / description
            setOcrBusy(true);
            void ocrImage(f)
              .then((res) => {
                const applied: string[] = [];
                if (res.amount && !multiPayer) { setAmount(String(res.amount)); applied.push(`${currency} ${res.amount}`); }
                if (res.date) { setDate(res.date); applied.push(res.date); }
                if (res.merchant && !description.trim()) { setDescription(res.merchant); applied.push(`“${res.merchant}”`); }
                if (applied.length) toast.success(`Receipt read — filled ${applied.join(' · ')}`);
              })
              .catch(() => { /* OCR optional — ignore failures */ })
              .finally(() => setOcrBusy(false));
          }}
        />
        {smsOpen && (
          <div className="w-full space-y-2">
            <textarea
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              placeholder={'Paste a UPI / bank SMS here…\n"Rs.450.00 debited from A/c X1234 at SWIGGY BANGALORE on 29-Nov-26. UPI Ref 123456789012"'}
              rows={4}
              className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[13px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
            />
            <button
              type="button"
              onClick={() => {
                const r = parseSms(smsText);
                const applied: string[] = [];
                if (r.amount && !multiPayer) { setAmount(String(r.amount)); applied.push(`${currency} ${r.amount}`); }
                if (r.merchant && !description.trim()) { setDescription(r.merchant); applied.push(`“${r.merchant}”`); }
                if (r.date) { setDate(r.date); applied.push(r.date); }
                if (applied.length) { toast.success(`SMS parsed — filled ${applied.join(' · ')}${r.ref ? ` (ref ${r.ref})` : ''}`); setSmsOpen(false); }
                else toast.error('Could not find an amount in that SMS');
              }}
              disabled={!smsText.trim()}
              className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white active:scale-95 disabled:opacity-50"
            >
              Parse & fill
            </button>
          </div>
        )}
        {voiceOn && voiceHint && (
          <p className="w-full animate-pulse px-1 text-[11px] font-semibold text-red-500">{voiceHint}</p>
        )}
      </div>

      {/* tags */}
      <div>
        <FieldLabel icon={Tag} label="Tags" />
        <div className="flex flex-wrap items-center gap-1.5">
          {tags.map((tag) => (
            <span key={tag} className="flex items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-bold text-primary">
              #{tag}
              <button
                type="button"
                aria-label={`Remove tag ${tag}`}
                onClick={() => setTags((prev) => prev.filter((t) => t !== tag))}
                className="active:scale-90"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
          <input
            value={tagInput}
            onChange={(e) => {
              const v = e.target.value;
              if (v.endsWith(',') || v.endsWith(' ')) {
                const t = v.slice(0, -1).replace(/^#/, '').trim().toLowerCase();
                if (t && !tags.includes(t)) setTags((prev) => [...prev, t].slice(0, 12));
                setTagInput('');
              } else setTagInput(v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                const t = tagInput.replace(/^#/, '').trim().toLowerCase();
                if (t && !tags.includes(t)) setTags((prev) => [...prev, t].slice(0, 12));
                setTagInput('');
              }
            }}
            onBlur={() => {
              const t = tagInput.replace(/^#/, '').trim().toLowerCase();
              if (t && !tags.includes(t)) setTags((prev) => [...prev, t].slice(0, 12));
              setTagInput('');
            }}
            placeholder="Add #tag…"
            className="w-28 rounded-full border border-border bg-foreground/[0.04] px-3 py-1.5 text-xs font-semibold outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
        </div>
      </div>

      {/* duplicate warning */}
      {dupWarning && (
        <div className="flex items-start gap-2.5 rounded-2xl bg-amber-500/10 px-4 py-3 ring-1 ring-amber-500/30">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
          <p className="flex-1 text-[13px] font-semibold text-amber-700 dark:text-amber-400">{dupWarning}</p>
          <button
            type="button"
            onClick={() => { setDupWarning(null); void handleSubmit(undefined, true); }}
            className="shrink-0 rounded-full bg-amber-500 px-3 py-1.5 text-xs font-bold text-white active:scale-95"
          >
            Add anyway
          </button>
        </div>
      )}

      {/* currency picker */}
      <div>
        <FieldLabel icon={Coins} label="Currency" />
        <div className="flex flex-wrap gap-1.5">
          {(showAllCurrencies ? allCurrencies : quickCurrencies).map((c) => (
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
          <button
            type="button"
            onClick={() => setShowAllCurrencies((v) => !v)}
            className="rounded-full px-3 py-1.5 text-xs font-bold text-primary"
          >
            {showAllCurrencies ? 'Less' : 'All…'}
          </button>
        </div>
      </div>

      {/* category grid */}
      <div>
        <FieldLabel icon={Split} label="Category" />
        <div className="grid grid-cols-4 gap-2">
          {EXPENSE_CATEGORIES.map((c) => {
            const meta = categoryMeta(c);
            const active = category === c;
            return (
              <button
                type="button"
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-2xl border px-1 py-2.5 transition-all active:scale-95',
                  active ? 'glass-strong border-primary/40 shadow-ios' : 'border-transparent bg-foreground/[0.04]'
                )}
              >
                <meta.icon className={cn('h-5 w-5', active ? 'text-primary' : 'text-foreground/50')} />
                <span className={cn('text-[9px] font-semibold leading-tight text-center', active ? 'text-foreground' : 'text-muted-foreground')}>
                  {c}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* paid by */}
      <div>
        <FieldLabel icon={Users} label={multiPayer ? 'Paid by (multiple — enter each amount)' : 'Paid by'} />
        <div className="flex flex-wrap gap-2">
          {groupMembers.map((m) => {
            const active = multiPayer
              ? (parseFloat(payerAmounts[m.id] ?? '') || 0) > 0
              : paidBy === m.id;
            return (
              <button
                type="button"
                key={m.id}
                onClick={() => {
                  if (multiPayer) {
                    setPayerAmounts((prev) => {
                      const next = { ...prev };
                      if ((parseFloat(next[m.id] ?? '') || 0) > 0) delete next[m.id];
                      else next[m.id] = amount || '';
                      return next;
                    });
                  } else setPaidBy(m.id);
                }}
                className={cn(
                  'flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 transition-all active:scale-95',
                  active ? 'glass-strong shadow-ios ring-1 ring-primary/40' : 'bg-foreground/[0.05]'
                )}
              >
                <Avatar name={m.name} size={26} />
                <span className={cn('text-[13px] font-semibold', active ? 'text-foreground' : 'text-foreground/60')}>{m.name}</span>
              </button>
            );
          })}
          {groupMembers.length === 0 && (
            <p className="text-sm text-muted-foreground">Add members first (Members tab).</p>
          )}
          {groupMembers.length > 1 && (
            <button
              type="button"
              onClick={() => setMultiPayer((v) => !v)}
              className="rounded-full px-3 py-1.5 text-xs font-bold text-primary active:scale-95"
            >
              {multiPayer ? 'Single payer' : 'Multiple payers…'}
            </button>
          )}
        </div>
        {multiPayer && (
          <div className="mt-2 space-y-2">
            {groupMembers.map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar name={m.name} size={28} />
                <span className="flex-1 text-sm font-semibold">{m.name}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="0.00"
                  value={payerAmounts[m.id] ?? ''}
                  onChange={(e) => setPayerAmounts((prev) => ({ ...prev, [m.id]: e.target.value }))}
                  className="w-28 rounded-xl border border-border bg-foreground/[0.04] px-3 py-2 text-right text-sm font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
                />
              </div>
            ))}
            <p className="rounded-xl bg-foreground/[0.04] px-3 py-2 text-center text-[13px] font-semibold text-muted-foreground tabular-nums">
              Total {formatCurrency(effectiveAmount, currency)}
            </p>
          </div>
        )}
      </div>

      {/* participants */}
      <div>
        <FieldLabel icon={Users} label={`Split between (${participants.length})`} />
        <div className="flex flex-wrap gap-2">
          {groupMembers.map((m) => {
            const active = participants.includes(m.id);
            return (
              <button
                type="button"
                key={m.id}
                onClick={() => toggleParticipant(m.id)}
                className={cn(
                  'flex items-center gap-2 rounded-full py-1.5 pr-3.5 pl-1.5 transition-all active:scale-95',
                  active ? 'bg-primary/15 ring-1 ring-primary/50' : 'bg-foreground/[0.05] opacity-60'
                )}
              >
                <Avatar name={m.name} size={26} />
                <span className="text-[13px] font-semibold">{m.name}</span>
                <span className={cn('h-4 w-4 rounded-full border-2 flex items-center justify-center', active ? 'border-primary bg-primary' : 'border-foreground/30')}>
                  {active && <span className="h-1.5 w-1.5 rounded-full bg-white" />}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* payer not included in split */}
      <button
        type="button"
        onClick={() => setExcludePayer((v) => !v)}
        className="flex w-full items-center gap-3 rounded-2xl bg-foreground/[0.04] px-4 py-3 text-left active:scale-[0.99]"
      >
        <span className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors', excludePayer ? 'border-primary bg-primary' : 'border-foreground/25')}>
          {excludePayer && <Check className="h-4 w-4 text-white" strokeWidth={3.5} />}
        </span>
        <span className="flex-1 text-[14px] font-semibold">Payer doesn&apos;t owe a share</span>
        <span className="text-[11px] font-medium text-muted-foreground">e.g. your own groceries</span>
      </button>

      {/* split method */}
      <div>
        <FieldLabel icon={Split} label="Split method" />
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {(['equal', 'shares', 'custom', 'items'] as const).map((method) => (
            <button
              type="button"
              key={method}
              onClick={() => setSplitMethod(method)}
              className={cn(
                'rounded-2xl py-2.5 text-[13px] font-bold transition-all active:scale-95',
                splitMethod === method ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
              )}
            >
              {method === 'equal' ? 'Equally' : method === 'shares' ? 'By shares' : method === 'custom' ? 'Custom' : 'Itemized'}
            </button>
          ))}
        </div>

        {splitMethod === 'equal' && participants.length > 0 && previewAmount > 0 && (
          <p className="mt-2 rounded-xl bg-foreground/[0.04] px-3 py-2 text-center text-[13px] font-semibold text-muted-foreground">
            {(() => {
              const n = excludePayer && participants.includes(paidBy) ? participants.length - 1 : participants.length;
              return <>≈ {formatCurrency(previewAmount / Math.max(1, n), currency)} each for {n} person{n === 1 ? '' : 's'}{n !== participants.length && ' (payer excluded)'}</>;
            })()}
          </p>
        )}

        {splitMethod === 'shares' && participants.length >= 2 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {participants.length === 2 && (
              <>
                <PresetBtn label="50/50" onClick={() => setSplitShares({ [participants[0]]: 1, [participants[1]]: 1 })} />
                <PresetBtn label="60/40" onClick={() => setSplitShares({ [participants[0]]: 3, [participants[1]]: 2 })} />
                <PresetBtn label="70/30" onClick={() => setSplitShares({ [participants[0]]: 7, [participants[1]]: 3 })} />
              </>
            )}
            {participants.length === 3 && (
              <PresetBtn label="Thirds" onClick={() => setSplitShares(Object.fromEntries(participants.map((id) => [id, 1])))} />
            )}
            <PresetBtn label="Equal" onClick={() => setSplitShares(Object.fromEntries(participants.map((id) => [id, 1])))} />
          </div>
        )}

        {splitMethod === 'shares' && (
          <div className="mt-3 space-y-2">
            {groupMembers.filter((m) => participants.includes(m.id)).map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar name={m.name} size={28} />
                <span className="flex-1 text-sm font-semibold">{m.name}</span>
                {previewAmount > 0 && (
                  <span className="w-24 text-right text-xs font-semibold tabular-nums text-muted-foreground">
                    ≈ {formatCurrency((previewAmount * shareOf(m.id)) / totalShares, currency)}
                  </span>
                )}
                <div className="flex items-center gap-1 rounded-full bg-foreground/[0.06] p-0.5">
                  <button
                    type="button"
                    onClick={() => setSplitShares((prev) => ({ ...prev, [m.id]: Math.max(1, shareOf(m.id) - 1) }))}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold active:scale-90"
                  >−</button>
                  <span className="w-6 text-center text-sm font-bold tabular-nums">{shareOf(m.id)}×</span>
                  <button
                    type="button"
                    onClick={() => setSplitShares((prev) => ({ ...prev, [m.id]: shareOf(m.id) + 1 }))}
                    className="flex h-6 w-6 items-center justify-center rounded-full text-sm font-bold active:scale-90"
                  >+</button>
                </div>
              </div>
            ))}
            {previewAmount > 0 && (
              <p className="rounded-xl bg-foreground/[0.04] px-3 py-2 text-center text-[13px] font-semibold text-muted-foreground">
                {totalShares} total shares · largest share {formatCurrency((previewAmount * Math.max(...participants.map(shareOf))) / totalShares, currency)}
              </p>
            )}
          </div>
        )}

        {splitMethod === 'items' && (
          <div className="mt-3 space-y-3">
            {items.map((item, idx) => (
              <div key={idx} className="rounded-2xl bg-foreground/[0.04] p-3">
                <div className="flex items-center gap-2">
                  <input
                    value={item.name}
                    onChange={(e) => setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, name: e.target.value } : it)))}
                    placeholder="Item — e.g. Pizza"
                    className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm font-semibold outline-none dark:bg-white/[0.06]"
                  />
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={item.amount || ''}
                    onChange={(e) => setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, amount: parseFloat(e.target.value) || 0 } : it)))}
                    placeholder="0.00"
                    className="w-24 shrink-0 rounded-xl border border-border bg-background px-3 py-2 text-right text-sm font-semibold tabular-nums outline-none dark:bg-white/[0.06]"
                  />
                  <button
                    type="button"
                    aria-label="Remove item"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/40 active:scale-90 hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {groupMembers.filter((m) => participants.includes(m.id)).map((m) => {
                    const on = item.assignedTo.includes(m.id);
                    return (
                      <button
                        type="button"
                        key={m.id}
                        onClick={() =>
                          setItems((prev) =>
                            prev.map((it, i) =>
                              i === idx
                                ? { ...it, assignedTo: on ? it.assignedTo.filter((a) => a !== m.id) : [...it.assignedTo, m.id] }
                                : it
                            )
                          )
                        }
                        className={cn(
                          'flex items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1 text-[11px] font-bold transition-all active:scale-95',
                          on ? 'bg-primary/15 ring-1 ring-primary/50' : 'bg-foreground/[0.06] opacity-60'
                        )}
                      >
                        <Avatar name={m.name} size={18} />
                        {m.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => setItems((prev) => [...prev, { name: '', amount: 0, assignedTo: [...participants] }])}
              className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-foreground/[0.06] py-2.5 text-[13px] font-bold text-foreground/70 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" /> Add item
            </button>
            <p className="rounded-xl bg-foreground/[0.04] px-3 py-2 text-center text-[13px] font-semibold text-muted-foreground tabular-nums">
              Items total {formatCurrency(items.reduce((s, i) => s + (i.amount || 0), 0), currency)}
              {effectiveAmount > 0 && Math.abs(items.reduce((s, i) => s + (i.amount || 0), 0) - effectiveAmount) > 0.01 && (
                <span className="text-amber-500"> — doesn&apos;t match the {formatCurrency(effectiveAmount, currency)} total</span>
              )}
            </p>
          </div>
        )}

        {splitMethod === 'custom' && (
          <div className="mt-3 space-y-2">
            {groupMembers.filter((m) => participants.includes(m.id)).map((m) => (
              <div key={m.id} className="flex items-center gap-2">
                <Avatar name={m.name} size={28} />
                <span className="flex-1 text-sm font-semibold">{m.name}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="0.00"
                  value={customSplit[m.id] ?? ''}
                  onChange={(e) =>
                    setCustomSplit((prev) => ({ ...prev, [m.id]: parseFloat(e.target.value) || 0 }))
                  }
                  className="w-24 rounded-xl border border-border bg-foreground/[0.04] px-3 py-2 text-right text-sm font-semibold tabular-nums outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {/* date */}
      <div>
        <FieldLabel icon={CalendarDays} label="Date" />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[15px] font-medium outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
        />
      </div>

      {/* repeat */}
      <div>
        <FieldLabel icon={Repeat} label="Repeat" />
        <div className="flex flex-wrap gap-1.5">
          {REPEAT_OPTIONS.map((r) => (
            <button
              type="button"
              key={r.id}
              onClick={() => setRepeat(r.id)}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-xs font-bold transition-all active:scale-95',
                repeat === r.id ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
              )}
            >
              {r.label}
            </button>
          ))}
        </div>
        {repeat !== 'none' && (
          <p className="mt-2 text-xs font-medium text-muted-foreground">
            This expense will be created again every {repeat.replace('ly', '')} automatically.
          </p>
        )}
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="flex w-full items-center justify-center gap-2 rounded-full bg-primary py-4 text-[17px] font-bold text-white shadow-ios-lg transition-transform hover:scale-[1.01] active:scale-95 disabled:opacity-60"
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" /> {editing ? 'Saving…' : 'Adding…'}
          </>
        ) : (
          <>{editing ? 'Save changes' : <>Add {effectiveAmount ? formatCurrency(effectiveAmount, currency) : 'expense'}</>}</>
        )}
      </button>
    </form>
  );
}

function FieldLabel({ icon: Icon, label }: { icon: typeof Coins; label: string }) {
  return (
    <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
      <Icon className="h-3.5 w-3.5" /> {label}
    </p>
  );
}

function PresetBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full bg-foreground/[0.06] px-3 py-1.5 text-[11px] font-bold text-foreground/70 active:scale-95"
    >
      {label}
    </button>
  );
}
