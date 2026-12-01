'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

const STEPS: Record<string, string[]> = {
  groups: [
    'Create a group for your trip, flat or event — you get a share link instantly.',
    'Pin groups you use daily, and watch your spending trend in the chart above.',
    'Sign in (top right) to own groups across devices, get notifications and push alerts.',
  ],
  group: [
    'Tap + to add an expense — attach a receipt photo, split by shares or custom amounts.',
    'The Balances tab shows who owes whom and suggests the fewest transfers to settle up.',
    'Record payments, remind debtors, and tap any expense for comments and the full receipt.',
  ],
};

/** One-time coach card per page. Dismissed state persists in localStorage. */
export function Tour({ pageKey }: { pageKey: string }) {
  const steps = STEPS[pageKey];
  const storageKey = `xsplitter.tour.${pageKey}`;
  const [step, setStep] = useState<number | null>(null);

  useEffect(() => {
    if (!steps) return;
    try {
      if (!localStorage.getItem(storageKey)) queueMicrotask(() => setStep(0));
    } catch { /* ignore */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pageKey]);

  if (step === null || !steps) return null;

  const done = () => {
    try { localStorage.setItem(storageKey, '1'); } catch { /* ignore */ }
    setStep(null);
  };

  return (
    <AnimatePresence>
      <motion.div
        key={step}
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.97 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="glass-strong fixed bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] left-1/2 z-40 w-[calc(100vw-2rem)] max-w-sm -translate-x-1/2 rounded-3xl p-4 shadow-ios-lg sm:bottom-6"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-wide text-primary">
              Tip {step + 1}/{steps.length}
            </p>
            <p className="mt-1 text-[14px] font-medium">{steps[step]}</p>
          </div>
          <button onClick={done} aria-label="Dismiss tour" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-foreground/[0.06] active:scale-90">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex gap-1.5">
            {steps.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === step ? 'w-5 bg-primary' : 'w-1.5 bg-foreground/20'}`} />
            ))}
          </div>
          <button
            onClick={() => (step + 1 >= steps.length ? done() : setStep(step + 1))}
            className="rounded-full bg-primary px-4 py-2 text-xs font-bold text-white active:scale-95"
          >
            {step + 1 >= steps.length ? 'Got it' : 'Next'}
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
