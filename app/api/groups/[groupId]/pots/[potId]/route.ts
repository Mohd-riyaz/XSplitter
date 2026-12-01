import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addPotContribution, deletePot, getGroup, isUuid } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';

type Ctx = { params: Promise<{ groupId: string; potId: string }> };

/** DELETE — remove a pot (admin+). Contributions cascade. */
export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, potId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(potId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const ok = await deletePot(groupId, potId);
    if (!ok) return notFound('Pot not found');
    return NextResponse.json({ success: true });
  });
}

/** POST — contribute to a pot. Any member. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, potId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(potId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const body = await request.json();
    const amount = Number(body.amount);
    const memberId = String(body.memberId ?? '');
    if (!Number.isFinite(amount) || amount <= 0 || !memberId) return badRequest('Member and positive amount required');

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    if (!group.members.some((m) => m.id === memberId)) return badRequest('Not a member of this group');
    if (!group.pots.some((p) => p.id === potId)) return notFound('Pot not found');

    const contribution = await addPotContribution(groupId, potId, {
      memberId,
      amount,
      note: typeof body.note === 'string' ? body.note.slice(0, 200) : '',
    });

    const member = group.members.find((m) => m.id === memberId);
    void broadcastGroupEvent(groupId, user.id, userName(user), 'pot.contributed',
      `${member?.name ?? 'Someone'} added ${amount} to a pot`, `/groups/${groupId}`).catch(() => {});

    return NextResponse.json({ success: true, contribution }, { status: 201 });
  });
}
