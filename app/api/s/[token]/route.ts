import { NextResponse } from 'next/server';
import { handleRoute, notFound } from '@/lib/api';
import { getGroupByShareToken } from '@/lib/db';

type Ctx = { params: Promise<{ token: string }> };

/** Public read-only group view via share link. */
export async function GET(_request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { token } = await ctx.params;
    const group = await getGroupByShareToken(token);
    if (!group) return notFound('Link invalid or expired');
    return NextResponse.json({ group }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
