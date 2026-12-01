import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { listReports } from '@/lib/db';

export const dynamic = 'force-dynamic';

function isAdmin(request: Request): boolean {
  return (request.headers.get('cookie') ?? '').split(';').some((c) => c.trim() === 'admin_token=authenticated');
}

/** GET — list abuse reports (admin session cookie required). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    if (!isAdmin(request)) return NextResponse.json({ error: 'Admin session required' }, { status: 401 });
    const status = new URL(request.url).searchParams.get('status') ?? undefined;
    const reports = await listReports(status);
    return NextResponse.json({ reports }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
