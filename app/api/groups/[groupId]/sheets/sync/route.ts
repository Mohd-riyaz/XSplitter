import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid } from '@/lib/db';
import { syncGroupToSheet } from '@/lib/google-sheets';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';
import { userName } from '@/lib/auth';

type Ctx = { params: Promise<{ groupId: string }> };

/** POST — push all expenses to the linked sheet now. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    try {
      const { rows } = await syncGroupToSheet(group);
      void broadcastGroupEvent(groupId, guard.user.id, userName(guard.user), 'sheets.synced', `${rows} rows`, `/groups/${groupId}`).catch(() => {});
      return NextResponse.json({ success: true, rows }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Sync failed' }, { status: 502 });
    }
  });
}
