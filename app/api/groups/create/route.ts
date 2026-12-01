import { NextResponse } from 'next/server';

import { handleRoute } from '@/lib/api';

import { createGroup } from '@/lib/db';

import { createLog } from '@/lib/logger';

import { getUserFromRequest, userName } from '@/lib/auth';

import { clientIp, rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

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
      members: [
        { name: userName(user), email: user.email ?? '', preferredCurrency: data.baseCurrency || 'USD', role: 'owner' as const },
        ...(Array.isArray(data.members) ? data.members : []),
      ],
      ownerId: user.id,
      icon: typeof data.icon === 'string' ? data.icon : 'other',
    });

    await createLog({
      action: 'Group Created',
      type: 'group',
      details: `Created group "${group.name}" with ${group.members.length} members`,
      userId: user.id,
      status: 'success',
      metadata: { groupId: group._id, memberCount: group.members.length },
    });

    return NextResponse.json({ success: true, data: group }, { status: 201 });
  });
}
