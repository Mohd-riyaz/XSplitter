import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { ensureInboundEmail, getGroup, isUuid } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

/** GET — the group's inbound email address for email-to-expense import.
 *  Members can read it; anyone can then email an expense to it. */
export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const address = await ensureInboundEmail(groupId);
    return NextResponse.json({ inboundEmail: address });
  });
}
