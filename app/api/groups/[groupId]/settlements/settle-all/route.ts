import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid, settleAllGroup } from '@/lib/db';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';
import { userName } from '@/lib/auth';

type Ctx = { params: Promise<{ groupId: string }> };

/** POST — record one settlement per outstanding transfer, clearing every debt. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'settle');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const created = await settleAllGroup(groupId);
    void broadcastGroupEvent(groupId, guard.user.id, userName(guard.user), 'settlement.recorded',
      `Settle all — ${created.length} payment${created.length === 1 ? '' : 's'}`, `/groups/${groupId}`).catch(() => {});
    return NextResponse.json({ success: true, count: created.length, settlements: created }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
