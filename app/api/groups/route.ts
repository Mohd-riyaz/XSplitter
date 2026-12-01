import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { createGroup, getGroupsAggregates, getUserNetAcrossGroups, isUuid, listGroups } from '@/lib/db';
import { createLog } from '@/lib/logger';
import { getUserFromRequest, userName } from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

/**
 * Lists groups visible to the caller:
 *  - signed in → groups they own, plus recently-opened link ids (?ids=)
 *  - anonymous → only explicitly passed ?ids= (share links opened on this device)
 * Never returns "all groups" — the full list is admin-only.
 */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    const ids = (new URL(request.url).searchParams.get('ids') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(isUuid);
    const groups = await listGroups({ ownerId: user?.id ?? null, ids });
    const aggregates = await getGroupsAggregates(groups.map((g) => g._id));
    const net = user ? await getUserNetAcrossGroups(user.id, user.email).catch(() => null) : null;
    return NextResponse.json(
      { groups, aggregates, signedIn: Boolean(user), net },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  });
}

export async function POST(request: Request) {
  return handleRoute(async () => {
    if (!rateLimit(`mut:${clientIp(request)}`, 60, 60_000)) {
      return NextResponse.json({ error: 'Too many requests — slow down' }, { status: 429 });
    }
    const user = await getUserFromRequest(request);
    if (!user) {
      return NextResponse.json({ error: 'Sign in required to create a group' }, { status: 401 });
    }
    const data = await request.json();

    if (!data.name) {
      return NextResponse.json({ success: false, error: 'Group name is required' }, { status: 400 });
    }

    const group = await createGroup({
      name: data.name,
      description: data.description || '',
      baseCurrency: data.baseCurrency || 'USD',
      ownerId: user.id,
      icon: typeof data.icon === 'string' ? data.icon : 'other',
      requireApproval: Boolean(data.requireApproval),
      members: [{ name: userName(user), email: user.email ?? '', preferredCurrency: data.baseCurrency || 'USD', role: 'owner' }],
    });

    await createLog({
      action: 'Group Created',
      type: 'group',
      details: `Created group "${group.name}"`,
      userId: user.id,
      status: 'success',
      metadata: { groupId: group._id },
    });

    return NextResponse.json({ success: true, data: group }, { status: 201 });
  });
}
