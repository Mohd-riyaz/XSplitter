import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addSettlement, getGroup, isUuid } from '@/lib/db';
import { broadcastGroupEvent } from '@/lib/notify';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';


type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const body = await request.json();
    if (!body.from || !body.to || !body.amount || body.from === body.to) {
      return badRequest('from, to and a positive amount are required');
    }
    const guard = await requireRole(request, groupId, 'settle');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const settlement = await addSettlement(groupId, {
      from: body.from,
      to: body.to,
      amount: Number(body.amount),
      currency: body.currency || group.baseCurrency,
      note: body.note,
    });
    void broadcastGroupEvent(groupId, user.id, userName(user), 'settlement.recorded', `${settlement.amount} ${settlement.currency}`, `/groups/${groupId}`).catch(() => {});
    return NextResponse.json({ success: true, settlement }, { status: 201 });
  });
}
