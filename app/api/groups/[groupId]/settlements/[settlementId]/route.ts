import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { deleteSettlement, isUuid } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';


type Ctx = { params: Promise<{ groupId: string; settlementId: string }> };

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, settlementId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(settlementId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'settle');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    await deleteSettlement(groupId, settlementId);
    return NextResponse.json({ success: true });
  });
}
