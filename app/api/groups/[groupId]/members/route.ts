import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addMember, getGroup, isUuid } from '@/lib/db';
import { broadcastGroupEvent } from '@/lib/notify';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';

import { createLog } from '@/lib/logger';

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');

    const data = await request.json();
    const { name, email, preferredCurrency } = data;

    if (!name || !email) {
      return badRequest('Name and email are required');
    }
    const guard = await requireRole(request, groupId, 'members.manage');
    if (!guard.ok) return guard.response;
    const user = guard.user;


    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const member = await addMember(groupId, { name, email, preferredCurrency });

    void broadcastGroupEvent(groupId, user.id, userName(user), 'member.joined', `${member.name} joined`, `/groups/${groupId}`).catch(() => {});

    await createLog({
      action: 'Member Added',
      type: 'member',
      details: `Added ${member.name} to group "${group.name}"`,
      userId: member.id,
      status: 'success',
      metadata: { groupId, memberId: member.id, email: member.email },
    });

    return NextResponse.json({ success: true, member }, { status: 201 });
  });
}
