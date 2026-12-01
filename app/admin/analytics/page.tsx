'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'motion/react';
import {
  Area, AreaChart, Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid,
} from 'recharts';
import { BarChart3, Users2, Layers, TrendingUp } from 'lucide-react';
import { toast } from 'sonner';
import { IosIcon } from '@/components/liquid/ios-icon';
import { SegmentedControl } from '@/components/liquid/segmented-control';

interface AnalyticsData {
  overview: { totalGroups: number; activeUsers: number };
  dailyActivity: { dates: string[]; groups: number[] };
  membershipStats: { labels: string[]; data: number[] };
}

const FILTERS = ['week', 'month', 'year', 'all'] as const;
type Filter = (typeof FILTERS)[number];
const CHART_COLORS = ['#0A84FF', '#30D158', '#FF9F0A', '#BF5AF2'];

const tooltipStyle = {
  borderRadius: 16,
  border: 'none',
  boxShadow: '0 8px 30px rgba(0,0,0,.15)',
  background: 'rgba(255,255,255,.92)',
  backdropFilter: 'blur(12px)',
} as const;

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [timeFilter, setTimeFilter] = useState<Filter>('month');

  const fetchAnalyticsData = useCallback(async () => {
    try {
      setIsLoading(true);
      const response = await fetch(`/api/admin/analytics?filter=${timeFilter}`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Failed to fetch analytics data');
      setData(await response.json());
    } catch (error) {
      console.error(error);
      toast.error('Failed to load analytics');
    } finally {
      setIsLoading(false);
    }
  }, [timeFilter]);

  useEffect(() => {
    void Promise.resolve().then(() => fetchAnalyticsData());
  }, [fetchAnalyticsData]);

  const daily = data
    ? data.dailyActivity.dates.map((d, i) => ({ date: d, groups: data.dailyActivity.groups[i] }))
    : [];
  const membership = data
    ? data.membershipStats.labels.map((l, i) => ({ name: l, value: data.membershipStats.data[i] }))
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
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Analytics</h1>
          <p className="mt-1 text-sm text-muted-foreground">Growth and usage across all groups.</p>
        </div>
        <SegmentedControl
          options={[...FILTERS]}
          value={timeFilter}
          onChange={setTimeFilter}
          labels={{ week: 'Week', month: 'Month', year: 'Year', all: 'All' }}
        />
      </motion.div>

      {/* overview tiles */}
      <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { label: 'Total groups', value: data?.overview.totalGroups ?? '—', icon: Layers, gradient: 'from-blue-400 to-blue-600' },
          { label: 'Active members', value: data?.overview.activeUsers ?? '—', icon: Users2, gradient: 'from-green-400 to-emerald-600' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, delay: 0.1 + i * 0.06 }}
            className="card-ios p-4 sm:p-5"
          >
            <IosIcon icon={s.icon} gradient={s.gradient} size={36} className="mb-3" />
            <p className="text-2xl font-extrabold tracking-tight tabular-nums sm:text-3xl">{s.value}</p>
            <p className="text-xs font-medium text-muted-foreground">{s.label}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-5">
        {/* daily activity */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="card-ios p-5 lg:col-span-3"
        >
          <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
            <TrendingUp className="h-4 w-4 text-primary" /> New groups over time
          </h3>
          <div className="h-56 w-full">
            {isLoading ? (
              <div className="h-full animate-pulse rounded-2xl bg-foreground/[0.05]" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                  <defs>
                    <linearGradient id="adminTrend" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0A84FF" stopOpacity={0.45} />
                      <stop offset="100%" stopColor="#0A84FF" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 6" stroke="rgba(128,128,128,.18)" vertical={false} />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} tick={{ fontSize: 10, fill: 'gray' }} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'gray' }} allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown) => [Number(v), 'Groups']} />
                  <Area type="monotone" dataKey="groups" stroke="#0A84FF" strokeWidth={2.5} fill="url(#adminTrend)" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </motion.div>

        {/* membership distribution */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="card-ios p-5 lg:col-span-2"
        >
          <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
            <BarChart3 className="h-4 w-4 text-primary" /> Group sizes
          </h3>
          <div className="h-40 w-full">
            {isLoading ? (
              <div className="h-full animate-pulse rounded-2xl bg-foreground/[0.05]" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={membership} dataKey="value" nameKey="name" innerRadius="58%" outerRadius="85%" paddingAngle={3} strokeWidth={0}>
                    {membership.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: unknown, n: unknown) => [Number(v), `${n} members`]} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="mt-3 grid grid-cols-2 gap-1.5">
            {membership.map((m, i) => (
              <div key={m.name} className="flex items-center gap-1.5 rounded-xl bg-foreground/[0.04] px-2.5 py-1.5 text-xs font-semibold">
                <span className="h-2 w-2 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span className="text-muted-foreground">{m.name}</span>
                <span className="ml-auto tabular-nums">{m.value}</span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      {/* bar chart of membership raw counts */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.4 }}
        className="card-ios mt-4 p-5"
      >
        <h3 className="mb-4 flex items-center gap-2 text-[15px] font-bold">
          <Users2 className="h-4 w-4 text-primary" /> Membership distribution
        </h3>
        <div className="h-44 w-full">
          {isLoading ? (
            <div className="h-full animate-pulse rounded-2xl bg-foreground/[0.05]" />
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={membership} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 6" stroke="rgba(128,128,128,.18)" vertical={false} />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: 'gray' }} dy={6} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'gray' }} allowDecimals={false} />
                <Tooltip cursor={{ fill: 'rgba(128,128,128,.08)' }} contentStyle={tooltipStyle} formatter={(v: unknown) => [Number(v), 'Groups']} />
                <Bar dataKey="value" radius={[10, 10, 10, 10]} maxBarSize={56}>
                  {membership.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </motion.div>
    </div>
  );
}
