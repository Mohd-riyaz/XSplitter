import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { searchMembersAdmin } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const q = new URL(request.url).searchParams.get('q') || '';
    const members = await searchMembersAdmin(q);
    return NextResponse.json({ members }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
