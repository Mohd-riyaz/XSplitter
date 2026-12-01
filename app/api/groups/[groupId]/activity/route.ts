import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid, listActivity } from '@/lib/db';

type Ctx = { params: Promise<{ groupId: string }> };

export const dynamic = 'force-dynamic';

export async function GET(_request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const activity = await listActivity(groupId);
    return NextResponse.json({ activity }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
