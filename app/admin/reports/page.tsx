'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import { Flag, RefreshCw, Loader2, Inbox, CircleCheck, CircleX, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { IosIcon } from '@/components/liquid/ios-icon';
import { SegmentedControl } from '@/components/liquid/segmented-control';
import { cn } from '@/lib/utils';

interface Report {
  id: string;
  shareToken: string | null;
  groupId: string | null;
  groupName: string | null;
  reason: string;
  details: string | null;
  reporterEmail: string | null;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
  resolvedAt: string | null;
}

export default function ReportsPage() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'open' | 'reviewed' | 'dismissed'>('open');
  const [busyId, setBusyId] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/reports${filter === 'all' ? '' : `?status=${filter}`}`, { cache: 'no-store' });
      if (!res.ok) throw new Error('Failed');
      setReports((await res.json()).reports ?? []);
    } catch {
      toast.error('Failed to load reports');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void Promise.resolve().then(() => { setLoading(true); void fetchReports(); }); }, [fetchReports]);

  const resolve = async (id: string, status: 'reviewed' | 'dismissed') => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/admin/reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) throw new Error('Failed');
      toast.success(status === 'reviewed' ? 'Marked reviewed' : 'Dismissed');
      await fetchReports();
    } catch {
      toast.error('Could not update the report');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
          <Flag className="h-5 w-5 text-destructive" /> Abuse reports
        </h1>
        <div className="flex items-center gap-2">
          <SegmentedControl
            options={['open', 'all', 'reviewed', 'dismissed'] as const}
            value={filter}
            onChange={setFilter}
            labels={{ open: 'Open', all: 'All', reviewed: 'Reviewed', dismissed: 'Dismissed' }}
          />
          <button
            onClick={() => void fetchReports()}
            aria-label="Refresh reports"
            className="glass-subtle flex h-9 w-9 items-center justify-center rounded-full active:scale-90"
          >
            <RefreshCw className={cn('h-4 w-4', loading && 'animate-spin')} />
          </button>
        </div>
      </div>

      {loading ? (
        <div className="card-ios flex items-center justify-center py-14">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : reports.length === 0 ? (
        <div className="card-ios flex flex-col items-center px-6 py-14 text-center">
          <IosIcon icon={Inbox} gradient="from-gray-300 to-gray-500" size={52} />
          <p className="mt-3 text-[15px] font-semibold">No {filter === 'all' ? '' : filter} reports</p>
          <p className="text-sm text-muted-foreground">Reports submitted from public share pages land here.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {reports.map((r) => (
              <motion.div
                key={r.id}
                layout
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98 }}
                className="card-ios p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[15px] font-bold">
                      {r.reason}
                      <span className={cn(
                        'flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                        r.status === 'open' && 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
                        r.status === 'reviewed' && 'bg-green-500/15 text-green-600 dark:text-green-400',
                        r.status === 'dismissed' && 'bg-foreground/[0.08] text-muted-foreground',
                      )}>
                        {r.status === 'open' && <Clock className="h-3 w-3" />}
                        {r.status === 'reviewed' && <CircleCheck className="h-3 w-3" />}
                        {r.status === 'dismissed' && <CircleX className="h-3 w-3" />}
                        {r.status}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {r.groupName ? `group: ${r.groupName} · ` : ''}link /s/{(r.shareToken ?? '').slice(0, 8)}…
                      {r.reporterEmail ? ` · reported by ${r.reporterEmail}` : ''} · {formatDistanceToNow(new Date(r.createdAt), { addSuffix: true })}
                    </p>
                    {r.details && <p className="mt-1.5 whitespace-pre-wrap rounded-xl bg-foreground/[0.04] px-3 py-2 text-[13px]">{r.details}</p>}
                  </div>
                  {r.status === 'open' && (
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        onClick={() => void resolve(r.id, 'reviewed')}
                        disabled={busyId === r.id}
                        className="rounded-full bg-green-500/15 px-3 py-1.5 text-xs font-bold text-green-600 active:scale-95 dark:text-green-400"
                      >
                        Reviewed
                      </button>
                      <button
                        onClick={() => void resolve(r.id, 'dismissed')}
                        disabled={busyId === r.id}
                        className="rounded-full bg-foreground/[0.07] px-3 py-1.5 text-xs font-bold text-foreground/70 active:scale-95"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </div>
  );
}
