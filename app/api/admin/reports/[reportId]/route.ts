import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { isUuid, resolveReport } from '@/lib/db';

type Ctx = { params: Promise<{ reportId: string }> };

function isAdmin(request: Request): boolean {
  return (request.headers.get('cookie') ?? '').split(';').some((c) => c.trim() === 'admin_token=authenticated');
}

/** PATCH {status: 'reviewed'|'dismissed'} — resolve a report. */
export async function PATCH(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    if (!isAdmin(request)) return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    const { reportId } = await ctx.params;
    if (!isUuid(reportId)) return badRequest('Invalid ID');
    const body = await request.json();
    const status = body.status === 'dismissed' ? 'dismissed' : 'reviewed';
    await resolveReport(reportId, status);
    return NextResponse.json({ success: true });
  });
}
