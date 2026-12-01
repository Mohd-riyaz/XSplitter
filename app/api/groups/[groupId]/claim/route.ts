import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getUserFromRequest, userName } from '@/lib/auth';
import { claimGroup, isUuid } from '@/lib/db';

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(_request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const user = await getUserFromRequest(_request);
    if (!user) return NextResponse.json({ error: 'Sign in required to claim a group' }, { status: 401 });
    const { claimed, group } = await claimGroup(groupId, user.id, user.email ?? '', userName(user));
    if (!group) return notFound('Group not found');
    return NextResponse.json({ success: true, claimed, group });
  });
}
