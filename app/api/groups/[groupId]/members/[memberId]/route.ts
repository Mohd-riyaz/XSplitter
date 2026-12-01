import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { isUuid, removeMember, setMemberRole, updateMember, type MemberRole } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; memberId: string }> };

const ROLES: MemberRole[] = ['owner', 'admin', 'member'];

export async function PATCH(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, memberId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(memberId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'members.manage');
    if (!guard.ok) return guard.response;
    const body = await request.json();

    // Only the group owner may grant/revoke the owner role or edit an owner.
    if (body.role !== undefined) {
      if (!ROLES.includes(body.role)) return badRequest('Invalid role');
      if (guard.role !== 'owner') {
        return NextResponse.json({ error: 'Only the group owner can change roles' }, { status: 403 });
      }
      const updated = await setMemberRole(groupId, memberId, body.role);
      if (!updated) return notFound('Member not found');
      return NextResponse.json({ success: true, member: updated });
    }

    const member = await updateMember(groupId, memberId, {
      name: body.name,
      preferredCurrency: body.preferredCurrency,
    });
    if (!member) return notFound('Member not found');
    return NextResponse.json({ success: true, member });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, memberId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(memberId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'members.manage');
    if (!guard.ok) return guard.response;
    const removed = await removeMember(groupId, memberId);
    if (!removed) {
      return NextResponse.json({ error: 'Member not found (or is the group owner)' }, { status: 400 });
    }
    return NextResponse.json({ success: true });
  });
}
