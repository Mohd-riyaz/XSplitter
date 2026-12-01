'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from 'sonner';
import { Vote, Plus, X, Lock, Trash2, Loader2, Check } from 'lucide-react';
import type { Poll } from '@/types';
import { cn } from '@/lib/utils';
import { haptic } from '@/lib/haptics';

/** In-group polls: "where to eat Friday?" — one vote per viewer, changeable until closed. */
export function PollsPanel({ groupId, canManage }: { groupId: string; canManage: boolean }) {
  const [polls, setPolls] = useState<Poll[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/groups/${groupId}/polls`, { cache: 'no-store' });
      if (res.ok) setPolls((await res.json()).polls ?? []);
    } catch { /* silent */ } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => { void Promise.resolve().then(() => load()); }, [load]);

  const create = async () => {
    const q = question.trim();
    const opts = options.map((o) => o.trim()).filter(Boolean);
    if (!q || opts.length < 2) { toast.error('Add a question and at least 2 options'); return; }
    setBusy(true);
    try {
      const res = await fetch(`/api/groups/${groupId}/polls`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q, options: opts }),
      });
      if (res.status === 401) { toast.error('Sign in required to create a poll'); return; }
      if (!res.ok) throw new Error('failed');
      toast.success('Poll created');
      setCreating(false);
      setQuestion('');
      setOptions(['', '']);
      await load();
    } catch { toast.error('Could not create the poll'); } finally { setBusy(false); }
  };

  const vote = async (pollId: string, optionIndex: number) => {
    haptic(8);
    try {
      const res = await fetch(`/api/groups/${groupId}/polls/${pollId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optionIndex }),
      });
      if (res.ok) setPolls((await res.json()).polls ?? []);
      else if (res.status === 429) toast.error('Slow down — too many votes');
    } catch { /* offline — ignore */ }
  };

  const close = async (pollId: string) => {
    const res = await fetch(`/api/groups/${groupId}/polls/${pollId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ closed: true }),
    });
    if (res.ok) { toast.success('Poll closed'); await load(); }
  };

  const remove = async (pollId: string) => {
    const res = await fetch(`/api/groups/${groupId}/polls/${pollId}`, { method: 'DELETE' });
    if (res.ok) { toast.success('Poll deleted'); await load(); }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <h3 className="flex items-center gap-2 text-[15px] font-bold">
          <Vote className="h-4 w-4 text-primary" /> Polls
        </h3>
        <button
          onClick={() => setCreating((v) => !v)}
          className="flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-bold text-primary active:scale-95"
        >
          <Plus className="h-3.5 w-3.5" /> New poll
        </button>
      </div>

      {creating && (
        <div className="card-ios space-y-3 p-4">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Where to eat Friday?"
            className="w-full rounded-2xl border border-border bg-foreground/[0.04] px-4 py-3 text-[15px] font-semibold outline-none placeholder:text-foreground/35 focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
          />
          {options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              <input
                value={o}
                onChange={(e) => setOptions((prev) => prev.map((x, j) => (j === i ? e.target.value : x)))}
                placeholder={`Option ${i + 1}`}
                className="flex-1 rounded-2xl border border-border bg-foreground/[0.04] px-4 py-2.5 text-sm font-semibold outline-none focus:ring-2 focus:ring-ring dark:bg-white/[0.06]"
              />
              {options.length > 2 && (
                <button
                  type="button"
                  aria-label="Remove option"
                  onClick={() => setOptions((prev) => prev.filter((_, j) => j !== i))}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/40 active:scale-90"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, ''])}
              className="flex-1 rounded-full bg-foreground/[0.06] py-2.5 text-[13px] font-bold active:scale-95"
            >
              + Add option
            </button>
            <button
              type="button"
              onClick={() => void create()}
              disabled={busy}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary py-2.5 text-[13px] font-bold text-white active:scale-95 disabled:opacity-60"
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Create poll
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="card-ios flex items-center justify-center py-10">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : polls.length === 0 ? (
        <div className="card-ios px-6 py-10 text-center">
          <Vote className="mx-auto h-8 w-8 text-muted-foreground" />
          <p className="mt-2 text-[15px] font-semibold">No polls yet</p>
          <p className="text-sm text-muted-foreground">Ask the group where to eat, who drives, anything.</p>
        </div>
      ) : (
        <AnimatePresence initial={false}>
          {polls.map((poll) => {
            const totalVotes = poll.votes.reduce((s, v) => s + v.count, 0);
            return (
              <motion.div
                key={poll.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97 }}
                className="card-ios p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="flex-1 text-[15px] font-bold tracking-tight">
                    {poll.question}
                    {poll.closed && (
                      <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-foreground/[0.08] px-2 py-0.5 align-middle text-[10px] font-bold text-muted-foreground">
                        <Lock className="h-2.5 w-2.5" /> closed
                      </span>
                    )}
                  </p>
                  {canManage && (
                    <div className="flex shrink-0 gap-1">
                      {!poll.closed && (
                        <button
                          onClick={() => void close(poll.id)}
                          aria-label="Close poll"
                          title="Close poll"
                          className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/50 active:scale-90"
                        >
                          <Lock className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        onClick={() => void remove(poll.id)}
                        aria-label="Delete poll"
                        title="Delete poll"
                        className="flex h-7 w-7 items-center justify-center rounded-full bg-foreground/[0.06] text-foreground/50 active:scale-90 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
                <div className="mt-3 space-y-2">
                  {poll.options.map((opt, i) => {
                    const v = poll.votes.find((x) => x.optionIndex === i);
                    const count = v?.count ?? 0;
                    const pct = totalVotes > 0 ? (count / totalVotes) * 100 : 0;
                    const mine = poll.myVote === i;
                    return (
                      <button
                        key={i}
                        disabled={poll.closed}
                        onClick={() => void vote(poll.id, i)}
                        className={cn(
                          'relative w-full overflow-hidden rounded-2xl px-3.5 py-2.5 text-left transition-all active:scale-[0.99] disabled:cursor-default',
                          mine ? 'ring-2 ring-primary/60' : 'bg-foreground/[0.04]'
                        )}
                      >
                        <div
                          className={cn('absolute inset-y-0 left-0', mine ? 'bg-primary/20' : 'bg-foreground/[0.05]')}
                          style={{ width: `${pct}%` }}
                        />
                        <div className="relative flex items-center justify-between gap-2">
                          <span className={cn('flex min-w-0 items-center gap-1.5 text-[14px] font-semibold', mine && 'text-primary')}>
                            {mine && <Check className="h-3.5 w-3.5 shrink-0" />}
                            <span className="truncate">{opt}</span>
                          </span>
                          <span className="shrink-0 text-xs font-bold tabular-nums text-muted-foreground">
                            {count} · {Math.round(pct)}%
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 px-1 text-[11px] text-muted-foreground">
                  {totalVotes} vote{totalVotes === 1 ? '' : 's'}{poll.myVote !== null && poll.myVote !== undefined ? ' · you voted' : ''}
                </p>
              </motion.div>
            );
          })}
        </AnimatePresence>
      )}
    </div>
  );
}
