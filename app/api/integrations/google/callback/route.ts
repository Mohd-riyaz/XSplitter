import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getUserFromRequest } from '@/lib/auth';
import { exchangeCode, parseState, upsertSheetLink } from '@/lib/google-sheets';

export const dynamic = 'force-dynamic';

/** Google OAuth redirect target — exchanges the code, stores tokens, bounces back to the group. */
export async function GET(request: Request) {
  return handleRoute(async () => {
    const url = new URL(request.url);
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state') ?? '';
    const origin = url.origin;
    const parsed = parseState(state);
    const user = await getUserFromRequest(request);
    const fail = NextResponse.redirect(`${origin}/groups${parsed ? `/${parsed.groupId}` : ''}?sheet=error`);
    if (!code || !parsed || !user || parsed.userId !== user.id) return fail;
    try {
      const t = await exchangeCode(code, origin);
      await upsertSheetLink({
        userId: user.id,
        groupId: parsed.groupId,
        spreadsheetId: 'pending', // replaced when the user pastes the sheet URL
        accessToken: t.access_token,
        refreshToken: t.refresh_token ?? null,
        tokenExpiresAt: new Date(Date.now() + (t.expires_in ?? 3600) * 1000).toISOString(),
      });
      return NextResponse.redirect(`${origin}/groups/${parsed.groupId}?sheet=connected`);
    } catch {
      return fail;
    }
  });
}
