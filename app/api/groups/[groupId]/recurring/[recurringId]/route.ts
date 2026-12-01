import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { isUuid, updateRecurring } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; recurringId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, recurringId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(recurringId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const body = await request.json();
    await updateRecurring(groupId, recurringId, {
      description: body.description !== undefined ? String(body.description) : undefined,
      amount: body.amount !== undefined ? Number(body.amount) : undefined,
      frequency: body.frequency !== undefined ? String(body.frequency) : undefined,
      nextDue: body.nextDue !== undefined ? String(body.nextDue) : undefined,
      paused: body.paused !== undefined ? Boolean(body.paused) : undefined,
    });
    return NextResponse.json({ success: true });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, recurringId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(recurringId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const { deleteRecurring } = await import('@/lib/db');
    await deleteRecurring(groupId, recurringId);
    return NextResponse.json({ success: true });
  });
}
