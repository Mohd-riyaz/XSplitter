import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid } from '@/lib/db';
import { getAuthUrl, getSheetLink, parseSpreadsheetId, sheetsConfigured, upsertSheetLink, deleteSheetLink } from '@/lib/google-sheets';
import { getUserFromRequest } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

/** GET — sheet link status (+ auth url when Google is configured). */
export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const link = await getSheetLink(groupId);
    return NextResponse.json({
      linked: Boolean(link),
      link,
      googleConfigured: sheetsConfigured(),
      authUrl: sheetsConfigured() ? getAuthUrl(new URL(request.url).origin, user.id, groupId) : null,
    }, { headers: { 'Cache-Control': 'no-store' } });
  });
}

/** POST {spreadsheetId | url, sheetName?} — link a spreadsheet to this group. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const body = await request.json();
    const id = parseSpreadsheetId(String(body.spreadsheetId ?? body.url ?? ''));
    if (!id) return badRequest('Paste a Google Sheets URL or spreadsheet ID');
    const existing = await getSheetLink(groupId);
    const link = await upsertSheetLink({
      userId: guard.user.id,
      groupId,
      spreadsheetId: id,
      sheetName: typeof body.sheetName === 'string' && body.sheetName.trim() ? body.sheetName.trim().slice(0, 60) : 'Expenses',
    });
    void existing;
    return NextResponse.json({ success: true, link });
  });
}

/** DELETE — unlink the sheet. */
export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    await deleteSheetLink(groupId);
    return NextResponse.json({ success: true });
  });
}
