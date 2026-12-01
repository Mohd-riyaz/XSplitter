import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { getShareStats, isUuid } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

/** GET — share-link analytics (views + last viewed) for owner/admin. */
export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const stats = await getShareStats(groupId);
    return NextResponse.json({ stats }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
