import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { closePoll, deletePoll, getGroup, isUuid } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; pollId: string }> };

/** PATCH {closed:true} — close a poll (admin+). DELETE — remove it (admin+). */
export async function PATCH(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, pollId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(pollId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const body = await request.json().catch(() => ({}));
    if (body.closed === true) {
      await closePoll(groupId, pollId);
      return NextResponse.json({ success: true });
    }
    return badRequest('Unknown action');
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, pollId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(pollId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    await deletePoll(groupId, pollId);
    return NextResponse.json({ success: true });
  });
}
