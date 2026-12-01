import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getGroupsAggregates, listGroupsForAdmin, supabaseAdmin } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  return handleRoute(async () => {
    const { groups: formattedGroups } = await listGroupsForAdmin();
    const aggregates = await getGroupsAggregates();
    const sb = supabaseAdmin();
    const [{ count: settlementCount }, { count: userCount }] = await Promise.all([
      sb.from('settlements').select('id', { count: 'exact', head: true }),
      sb.from('profiles').select('id', { count: 'exact', head: true }),
    ]);

    const totalGroups = formattedGroups.length;
    const activeGroups = formattedGroups.filter((g) => g.memberCount > 0).length;

    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const recentActivities = formattedGroups.filter(
      (g) => new Date(g.createdAt) >= weekAgo
    ).length;

    const memberDistribution = {
      empty: formattedGroups.filter((g) => g.memberCount === 0).length,
      small: formattedGroups.filter((g) => g.memberCount >= 1 && g.memberCount <= 3).length,
      medium: formattedGroups.filter((g) => g.memberCount >= 4 && g.memberCount <= 6).length,
      large: formattedGroups.filter((g) => g.memberCount >= 7).length,
    };

    const latestActivities = formattedGroups
      .slice()
      .sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 5)
      .map((group) => ({
        id: group.id,
        name: group.name,
        type: 'group',
        timestamp: new Date(group.createdAt).toISOString(),
        details: `Group created with ${group.memberCount} member${group.memberCount !== 1 ? 's' : ''}`,
      }));

    return NextResponse.json(
      {
        groups: formattedGroups,
        stats: {
          totalGroups,
          activeGroups,
          recentActivities,
          memberDistribution,
          totalExpenses: aggregates.totalExpenses,
          totalVolume: aggregates.totalVolume,
          settlementCount: settlementCount ?? 0,
          userCount: userCount ?? 0,
        },
        latestActivities,
      },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  });
}
