import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { createMoneyRequest, getGroup, getMemberByUser, isUuid } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';
import { validateCurrency } from '@/utils/currency';

type Ctx = { params: Promise<{ groupId: string }> };

/** POST — create a money request. `from` = caller's member (requester),
 *  `to` = the member being asked to pay. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'settle');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const amount = Number(body.amount);
    if (!body.to || !Number.isFinite(amount) || amount <= 0) return badRequest('Missing to-member or invalid amount');
    try { validateCurrency(body.currency || 'USD'); } catch { return badRequest('Invalid currency'); }

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const meMember = await getMemberByUser(groupId, user.id, user.email);
    if (!meMember) return badRequest('You are not a member of this group');
    const toMember = group.members.find((m) => m.id === body.to);
    if (!toMember) return badRequest('Recipient is not a member of this group');
    if (toMember.id === meMember.id) return badRequest('You cannot request money from yourself');

    const req = await createMoneyRequest(groupId, {
      from: meMember.id,
      to: toMember.id,
      amount,
      currency: body.currency || group.baseCurrency,
      note: typeof body.note === 'string' ? body.note.slice(0, 300) : '',
    });

    void broadcastGroupEvent(groupId, user.id, userName(user), 'request.created',
      `${meMember.name} requested ${amount} ${req.currency} from ${toMember.name}`, `/groups/${groupId}`).catch(() => {});

    return NextResponse.json({ success: true, request: req }, { status: 201 });
  });
}
