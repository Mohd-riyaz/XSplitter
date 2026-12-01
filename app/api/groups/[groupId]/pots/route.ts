import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { createPot, getGroup, getMemberByUser, isUuid } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';
import { validateCurrency } from '@/utils/currency';

type Ctx = { params: Promise<{ groupId: string }> };

/** POST — create a savings pot. Admin+ only. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const target = Number(body.targetAmount);
    if (!body.name || !String(body.name).trim() || !Number.isFinite(target) || target <= 0) {
      return badRequest('Name and a positive target amount are required');
    }
    try { validateCurrency(body.currency || 'USD'); } catch { return badRequest('Invalid currency'); }

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const meMember = await getMemberByUser(groupId, user.id, user.email);
    const pot = await createPot(groupId, {
      name: String(body.name).trim(),
      targetAmount: target,
      currency: body.currency || group.baseCurrency,
      createdBy: meMember?.id ?? null,
    });

    void broadcastGroupEvent(groupId, user.id, userName(user), 'pot.created',
      `${pot.name} · target ${pot.targetAmount} ${pot.currency}`, `/groups/${groupId}`).catch(() => {});

    return NextResponse.json({ success: true, pot }, { status: 201 });
  });
}
