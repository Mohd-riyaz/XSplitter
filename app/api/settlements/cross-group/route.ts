import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getCrossGroupNet, settleCrossGroup } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

export const dynamic = 'force-dynamic';

/** GET — net position vs each person across all my groups ("you owe Sam ₹2,400 across 3 groups"). */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const entries = await getCrossGroupNet(user.id, user.email);
    return NextResponse.json({ entries }, { headers: { 'Cache-Control': 'no-store' } });
  });
}

/** POST — record settle-all in every group where I owe someone. */
export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const done = await settleCrossGroup(user.id, user.email);
    return NextResponse.json({ success: true, groups: done, count: done.reduce((s, g) => s + g.count, 0) }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
