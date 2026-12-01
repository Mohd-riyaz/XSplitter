'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import {
  ScrollText, RefreshCw, Wand2, Loader2, Inbox, CircleCheck, CircleAlert, Clock, User,
} from 'lucide-react';
import { toast } from 'sonner';
import { IosIcon } from '@/components/liquid/ios-icon';
import { SearchBar } from '@/components/liquid/search-bar';
import { SegmentedControl } from '@/components/liquid/segmented-control';
import { cn } from '@/lib/utils';

interface Log {
  id: string;
  action: string;
  type: string;
  details: string;
  userId: string;
  timestamp: string;
  status: string;
}

export default function LogsPage() {
  const [logs, setLogs] = useState<Log[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'group' | 'member'>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | 'success' | 'pending' | 'failed'>('all');
  const [filterAction, setFilterAction] = useState<string>('all');
  const [actions, setActions] = useState<string[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchLogs = useCallback(async (silent = false) => {
    try {
      const response = await fetch('/api/admin/logs', { cache: 'no-store' });
      if (!silent) setIsRefreshing(true);
      if (!response.ok) throw new Error('Failed to fetch logs');
      const data = await response.json();
      setLogs(data.logs ?? []);
      setActions(data.actions ?? []);
    } catch {
      if (!silent) toast.error('Failed to load logs');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchLogs());
  }, [fetchLogs]);

  const handleExtract = async () => {
    try {
      setIsExtracting(true);
      const response = await fetch('/api/admin/logs/extract', { method: 'POST' });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.error || 'Extraction failed');
      toast.success(`Extracted ${data.count} historical logs`);
      await fetchLogs(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to extract logs');
    } finally {
      setIsExtracting(false);
    }
  };

  const filtered = useMemo(
    () =>
      logs.filter((l) => {
        const matchesSearch =
          l.action.toLowerCase().includes(searchTerm.toLowerCase()) ||
          l.details.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = filterType === 'all' || l.type === filterType;
        const matchesStatus = filterStatus === 'all' || l.status === filterStatus;
        const matchesAction = filterAction === 'all' || l.action === filterAction;
        return matchesSearch && matchesType && matchesStatus && matchesAction;
      }),
    [logs, searchTerm, filterType, filterStatus, filterAction]
  );

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="mt-4 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Audit logs</h1>
          <p className="mt-1 text-sm text-muted-foreground">{filtered.length} of {logs.length} entries</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => fetchLogs()}
            disabled={isRefreshing}
            className="glass-subtle flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-bold text-foreground/70 transition-transform active:scale-95"
          >
            <RefreshCw className={cn('h-4 w-4', isRefreshing && 'animate-spin')} />
            Refresh
          </button>
          <button
            onClick={handleExtract}
            disabled={isExtracting}
            className="flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-[13px] font-bold text-white shadow-ios transition-transform active:scale-95 disabled:opacity-60"
          >
            {isExtracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
            Rebuild from history
          </button>
        </div>
      </motion.div>

      {/* filters */}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:items-center">
        <SearchBar value={searchTerm} onChange={setSearchTerm} placeholder="Search logs" className="flex-1" />
        <SegmentedControl
          options={['all', 'group', 'member'] as const}
          value={filterType}
          onChange={setFilterType}
          labels={{ all: 'All', group: 'Groups', member: 'Members' }}
        />
        <SegmentedControl
          options={['all', 'success', 'pending', 'failed'] as const}
          value={filterStatus}
          onChange={setFilterStatus}
          labels={{ all: 'Any', success: 'OK', pending: 'Pending', failed: 'Failed' }}
        />
      </div>

      {/* action filter chips */}
      {actions.length > 0 && (
        <div className="no-scrollbar mt-2 flex gap-1.5 overflow-x-auto pb-1">
          {['all', ...actions].map((a) => (
            <button
              key={a}
              onClick={() => setFilterAction(a)}
              className={cn(
                'shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition-all active:scale-95',
                filterAction === a ? 'bg-primary text-white shadow-ios' : 'bg-foreground/[0.06] text-foreground/60'
              )}
            >
              {a === 'all' ? 'All actions' : a}
            </button>
          ))}
        </div>
      )}

      {/* log list */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.15 }}
        className="card-ios mt-4 overflow-hidden"
      >
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-foreground/[0.05]" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
            <IosIcon icon={Inbox} gradient="from-gray-300 to-gray-500" size={52} />
            <p className="mt-2 text-[15px] font-semibold">No logs match</p>
            <p className="text-sm text-muted-foreground">Try a different search or filter.</p>
          </div>
        ) : (
          <ul>
            <AnimatePresence initial={false}>
              {filtered.map((log, idx) => (
                <motion.li
                  key={log.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className={cn('flex items-start gap-3 px-4 py-3.5', idx > 0 && 'border-t border-foreground/[0.06]')}
                >
                  <IosIcon
                    icon={log.type === 'member' ? User : ScrollText}
                    gradient={log.type === 'member' ? 'from-purple-400 to-fuchsia-600' : 'from-blue-400 to-blue-600'}
                    size={36}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[15px] font-bold tracking-tight">{log.action}</p>
                      <span
                        className={cn(
                          'flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold',
                          log.status === 'success' && 'bg-green-500/15 text-green-600 dark:text-green-400',
                          log.status === 'pending' && 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
                          log.status === 'failed' && 'bg-red-500/15 text-red-600 dark:text-red-400'
                        )}
                      >
                        {log.status === 'success' && <CircleCheck className="h-3 w-3" />}
                        {log.status === 'failed' && <CircleAlert className="h-3 w-3" />}
                        {log.status === 'pending' && <Clock className="h-3 w-3" />}
                        {log.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[13px] text-muted-foreground">{log.details}</p>
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-muted-foreground/70">
                      <Clock className="h-3 w-3" />
                      {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
                    </p>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </motion.div>
    </div>
  );
}
