import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { deleteGroup, getGroup, getMembership, isUuid, updateGroup } from '@/lib/db';
import { getUserFromRequest, userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';


type Ctx = { params: Promise<{ groupId: string }> };

export async function GET(_request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    // viewer's role in this group (null when anonymous / no stake)
    const user = await getUserFromRequest(_request);
    const viewerRole = user ? (!group.ownerId ? 'admin' : await getMembership(groupId, user.id, user.email)) : null;

    return NextResponse.json({ group, viewerRole });
  });
}

export async function PUT(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');

    const updates = await request.json();
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const user = guard.user;
    const group = await updateGroup(groupId, {
      name: updates.name,
      description: updates.description,
      baseCurrency: updates.baseCurrency,
      archived: updates.archived,
      budgets: updates.budgets,
      requireApproval: updates.requireApproval,
    });
    if (!group) return notFound('Group not found');

    return NextResponse.json({ group });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.delete');
    if (!guard.ok) return guard.response;
    const user = guard.user;
    const deleted = await deleteGroup(groupId);
    if (!deleted) return notFound('Group not found');

    return NextResponse.json({ success: true, message: 'Group deleted successfully' });
  });
}
