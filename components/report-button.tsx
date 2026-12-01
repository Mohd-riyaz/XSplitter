'use client';

import { useState } from 'react';
import { Flag, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

const REASONS = ['Spam or scam', 'Personal data exposed', 'Inappropriate content', 'Broken / wrong group', 'Other'];

/** Report-abuse button for public share pages. Rate-limited server-side. */
export function ReportButton({ token }: { token: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shareToken: token, reason, details }),
      });
      if (res.ok) {
        toast.success('Report submitted — thank you');
        setOpen(false);
      } else if (res.status === 429) {
        toast.error('Too many reports — please slow down');
      } else {
        toast.error('Could not submit the report');
      }
    } catch {
      toast.error('Could not submit the report');
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-4 flex items-center gap-1.5 self-start text-xs font-semibold text-muted-foreground transition-colors hover:text-destructive active:scale-95"
      >
        <Flag className="h-3.5 w-3.5" /> Report this link
      </button>
    );
  }

  return (
    <div className="card-ios mt-4 space-y-2.5 p-4">
      <p className="flex items-center gap-1.5 text-[13px] font-bold text-destructive">
        <Flag className="h-4 w-4" /> Report this shared link
      </p>
      <div className="flex flex-wrap gap-1.5">
        {REASONS.map((r) => (
          <button
            key={r}
            onClick={() => setReason(r)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
              reason === r ? 'bg-destructive text-white' : 'bg-foreground/[0.06] text-foreground/60'
            }`}
          >
            {r}
          </button>
        ))}
      </div>
      <textarea
        value={details}
        onChange={(e) => setDetails(e.target.value)}
        rows={3}
        placeholder="Details (optional)…"
        className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-3.5 py-2.5 text-[13px] outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
      />
      <div className="flex gap-2">
        <button
          onClick={() => void submit()}
          disabled={busy}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-destructive py-2.5 text-sm font-bold text-white active:scale-95 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" />} Submit report
        </button>
        <button
          onClick={() => setOpen(false)}
          className="rounded-full bg-foreground/[0.06] px-4 py-2.5 text-sm font-bold active:scale-95"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
