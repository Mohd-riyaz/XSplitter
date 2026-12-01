import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getWrapped } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

/** GET /api/wrapped?year=2026 — yearly recap across all of the user's groups. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const url = new URL(request.url);
    const now = new Date();
    let year = Number(url.searchParams.get('year'));
    if (!Number.isInteger(year) || year < 2000 || year > now.getUTCFullYear() + 1) {
      year = now.getUTCFullYear();
    }
    const wrapped = await getWrapped(user.id, year);
    return NextResponse.json({ wrapped });
  });
}
