import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getUserFromRequest } from '@/lib/auth';
import { isUuid } from '@/lib/db';
import { getAuthUrl, sheetsConfigured } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

/** GET ?groupId= — returns the Google consent URL for linking a sheet to a group. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const groupId = new URL(request.url).searchParams.get('groupId') ?? '';
    if (!isUuid(groupId)) return NextResponse.json({ error: 'Invalid group ID' }, { status: 400 });
    if (!sheetsConfigured()) {
      return NextResponse.json({ error: 'Google integration not configured on this server (GOOGLE_CLIENT_ID/SECRET)' }, { status: 503 });
    }
    const origin = new URL(request.url).origin;
    return NextResponse.json({ url: getAuthUrl(origin, user.id, groupId) });
  });
}
