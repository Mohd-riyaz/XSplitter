'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { formatDistanceToNow } from 'date-fns';
import {
  Users2, Activity, Clock, Layers, ArrowUpRight, RefreshCw, Inbox, CircleDot, Archive, ArchiveRestore, UserSearch,
  Receipt, HandCoins, ShieldCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { IosIcon } from '@/components/liquid/ios-icon';
import { Avatar } from '@/components/liquid/avatar';
import { SearchBar } from '@/components/liquid/search-bar';

interface DashboardData {
  groups: Array<{
    id: string;
    groupId: string;
    name: string;
    type: string;
    memberCount: number;
    currency: string;
    createdAt: string;
    archived: boolean;
    status: 'active' | 'inactive';
  }>;
  stats: {
    totalGroups: number;
    activeGroups: number;
    recentActivities: number;
    memberDistribution: { empty: number; small: number; medium: number; large: number };
    totalExpenses?: number;
    totalVolume?: Record<string, number>;
    settlementCount?: number;
    userCount?: number;
  };
  latestActivities: Array<{ id: string; name: string; type: string; timestamp: string; details: string }>;
}

const container = {
  hidden: {},
  show: { transition: { staggerChildren: 0.06, delayChildren: 0.1 } },
};
const item = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] as const } },
};

export default function Dashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');
  const [memberQuery, setMemberQuery] = useState('');
  const [memberHits, setMemberHits] = useState<Array<{ id: string; name: string; email: string; preferredCurrency: string; groupId: string; groupName: string }> | null>(null);

  const searchMembers = useCallback(async (q: string) => {
    if (!q.trim()) { setMemberHits(null); return; }
    try {
      const res = await fetch(`/api/admin/members?q=${encodeURIComponent(q)}`, { cache: 'no-store' });
      const data = await res.json();
      setMemberHits(data.members ?? []);
    } catch {
      setMemberHits([]);
    }
  }, []);

  const toggleArchive = async (g: { id: string; archived: boolean }) => {
    try {
      const res = await fetch(`/api/groups/${g.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: !g.archived }),
      });
      if (!res.ok) throw new Error('failed');
      toast.success(g.archived ? 'Group restored' : 'Group archived');
      await fetchDashboardData(true);
    } catch {
      toast.error('Could not update group');
    }
  };

  const fetchDashboardData = useCallback(async (silent = false) => {
    try {
      const response = await fetch('/api/admin/dashboard', {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (!response.ok) throw new Error('Failed to fetch dashboard data');
      if (!silent) setRefreshing(true);
      setData(await response.json());
    } catch (error) {
      console.error('Dashboard fetch error:', error);
      if (!silent) toast.error('Failed to load dashboard');
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => fetchDashboardData());
    const interval = setInterval(() => fetchDashboardData(true), 30000);
    return () => clearInterval(interval);
  }, [fetchDashboardData]);

  const filteredGroups = (data?.groups ?? []).filter((g) =>
    g.name.toLowerCase().includes(query.toLowerCase())
  );

  const statTiles = data
    ? [
        { label: 'Total groups', value: data.stats.totalGroups, icon: Layers, gradient: 'from-blue-400 to-blue-600' },
        { label: 'Active groups', value: data.stats.activeGroups, icon: CircleDot, gradient: 'from-green-400 to-emerald-600' },
        { label: 'Members', value: data.groups.reduce((s, g) => s + g.memberCount, 0), icon: Users2, gradient: 'from-purple-400 to-fuchsia-600' },
        { label: 'Last 7 days', value: data.stats.recentActivities, icon: Clock, gradient: 'from-amber-400 to-orange-600' },
        { label: 'Expenses', value: data.stats.totalExpenses ?? 0, icon: Receipt, gradient: 'from-cyan-400 to-blue-600' },
        { label: 'Payments', value: data.stats.settlementCount ?? 0, icon: HandCoins, gradient: 'from-green-400 to-emerald-600' },
        { label: 'Users', value: data.stats.userCount ?? 0, icon: ShieldCheck, gradient: 'from-rose-400 to-red-600' },
      ]
    : [];

  return (
    <div>
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.08 }}
        className="mt-4 flex flex-wrap items-end justify-between gap-4"
      >
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">Everything happening across XSplitter, live.</p>
        </div>
        <button
          onClick={() => fetchDashboardData()}
          disabled={refreshing}
          className="glass-subtle flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-bold text-foreground/70 transition-transform active:scale-95"
        >
          <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </motion.div>

      {/* stat tiles */}
      <motion.div variants={container} initial="hidden" animate="show" className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statTiles.map((s) => (
          <motion.div key={s.label} variants={item} whileTap={{ scale: 0.97 }} className="card-ios p-4 sm:p-5">
            <IosIcon icon={s.icon} gradient={s.gradient} size={36} className="mb-3" />
            <p className="text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{s.value}</p>
            <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
          </motion.div>
        ))}
      </motion.div>

      <div className="mt-8 grid gap-4 lg:grid-cols-5">
        {/* groups list */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="lg:col-span-3"
        >
          <div className="mb-3 flex items-center gap-2 px-1">
            <SearchBar value={query} onChange={setQuery} placeholder="Search groups" className="flex-1" />
          </div>
          <div className="card-ios overflow-hidden">
            {isLoading ? (
              <div className="space-y-2 p-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="h-14 animate-pulse rounded-2xl bg-foreground/[0.05]" />
                ))}
              </div>
            ) : filteredGroups.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
                <IosIcon icon={Inbox} gradient="from-gray-300 to-gray-500" size={52} />
                <p className="mt-2 text-[15px] font-semibold">No groups found</p>
              </div>
            ) : (
              <ul>
                {filteredGroups.map((g, idx) => (
                  <li key={g.id} className={idx > 0 ? 'border-t border-foreground/[0.06]' : ''}>
                    <div className="group flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-foreground/[0.03]">
                      <Link href={`/admin/groups/${g.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar name={g.name || '?'} size={40} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-bold tracking-tight">
                            {g.name || 'Untitled group'}
                            {g.archived && <span className="ml-2 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400">archived</span>}
                          </p>
                          <p className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                            <Users2 className="h-3 w-3" /> {g.memberCount} member{g.memberCount === 1 ? '' : 's'}
                            <span>·</span>
                            <span>{g.currency}</span>
                            <span>·</span>
                            <span>{formatDistanceToNow(new Date(g.createdAt), { addSuffix: true })}</span>
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            g.status === 'active' ? 'bg-green-500/15 text-green-600 dark:text-green-400' : 'bg-foreground/[0.07] text-foreground/50'
                          }`}
                        >
                          {g.status}
                        </span>
                        <ArrowUpRight className="h-4 w-4 text-foreground/30 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </Link>
                      <button
                        onClick={() => void toggleArchive(g)}
                        aria-label={g.archived ? 'Restore group' : 'Archive group'}
                        title={g.archived ? 'Restore' : 'Archive'}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-foreground/30 transition-all hover:bg-foreground/[0.06] hover:text-foreground/70 active:scale-90"
                      >
                        {g.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.div>

        {/* latest activity + member search */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.4 }}
          className="space-y-4 lg:col-span-2"
        >
          <div className="card-ios p-4">
            <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
              <UserSearch className="h-4 w-4 text-primary" /> Find a member
            </h3>
            <SearchBar
              value={memberQuery}
              onChange={(v) => { setMemberQuery(v); void searchMembers(v); }}
              placeholder="Search name or email across all groups"
            />
            {memberHits !== null && (
              <ul className="mt-2 space-y-1">
                {memberHits.length === 0 && (
                  <li className="px-2 py-4 text-center text-sm text-muted-foreground">No members match.</li>
                )}
                {memberHits.map((m) => (
                  <li key={m.id}>
                    <Link href={`/admin/groups/${m.groupId}`} className="flex items-center gap-3 rounded-2xl px-2 py-2 hover:bg-foreground/[0.04]">
                      <Avatar name={m.name} size={30} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold">{m.name} <span className="font-normal text-muted-foreground">· {m.preferredCurrency}</span></p>
                        <p className="truncate text-[11px] text-muted-foreground">{m.email} · in {m.groupName}</p>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card-ios p-4">
            <h3 className="mb-2 flex items-center gap-2 px-1 text-[15px] font-bold">
              <Activity className="h-4 w-4 text-primary" /> Latest activity
            </h3>
            <ul className="space-y-1">
              {(data?.latestActivities ?? []).map((a) => (
                <li key={a.id} className="rounded-2xl px-2 py-2.5 hover:bg-foreground/[0.04]">
                  <p className="text-[13px] font-semibold">{a.name}</p>
                  <p className="text-xs text-muted-foreground">{a.details}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground/70">
                    {formatDistanceToNow(new Date(a.timestamp), { addSuffix: true })}
                  </p>
                </li>
              ))}
              {(data?.latestActivities ?? []).length === 0 && !isLoading && (
                <li className="px-2 py-6 text-center text-sm text-muted-foreground">No activity yet.</li>
              )}
            </ul>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
