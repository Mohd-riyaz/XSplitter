import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { createShareLink, isUuid, revokeShareLink } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

/** Create a public read-only link (owner/admin). expiresDays: 1|7|30|0=never */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const body = await request.json().catch(() => ({}));
    const days = [1, 7, 30, 0].includes(Number(body?.expiresDays)) ? Number(body.expiresDays) : 7;
    const { token, expiresAt } = await createShareLink(groupId, days || 3650);
    return NextResponse.json({ success: true, token, url: `/s/${token}`, expiresAt: days === 0 ? null : expiresAt });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    await revokeShareLink(groupId);
    return NextResponse.json({ success: true });
  });
}
