import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { createReport, getGroupByShareToken } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/ratelimit';

export const dynamic = 'force-dynamic';

/** POST — public abuse report for a shared link. Rate-limited per IP. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    if (!rateLimit(`report:${clientIp(request)}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many reports — slow down' }, { status: 429 });
    }
    const body = await request.json();
    const token = typeof body.shareToken === 'string' ? body.shareToken.slice(0, 64) : null;
    const reason = String(body.reason ?? '').trim();
    if (!token || !reason) return badRequest('shareToken and reason are required');
    const group = await getGroupByShareToken(token).catch(() => null);
    const user = await getUserFromRequest(request);
    const report = await createReport({
      shareToken: token,
      groupId: group?._id ?? null,
      reason,
      details: typeof body.details === 'string' ? body.details : '',
      reporterEmail: user?.email ?? (typeof body.email === 'string' ? body.email.slice(0, 200) : null),
    });
    return NextResponse.json({ success: true, id: report.id }, { status: 201 });
  });
}
