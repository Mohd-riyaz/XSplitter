import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { deletePotContribution, isUuid } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; contributionId: string }> };

/** DELETE — remove a contribution (admin+). */
export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, contributionId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(contributionId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const ok = await deletePotContribution(groupId, contributionId);
    if (!ok) return NextResponse.json({ error: 'Contribution not found' }, { status: 404 });
    return NextResponse.json({ success: true });
  });
}
