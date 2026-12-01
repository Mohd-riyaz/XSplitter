import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { importUserGroups } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

/** POST — restore a backup created by GET /api/export. Body: the backup JSON
 *  ({ app, version, exportedAt, groups: [...] }). Groups are recreated with
 *  fresh ids under the signed-in user; member ids are remapped by email. */
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }); }
    const groups = (body as { groups?: unknown })?.groups ?? body;
    if (!Array.isArray(groups)) {
      return NextResponse.json({ error: 'Invalid backup: expected { groups: [...] }' }, { status: 400 });
    }

    const result = await importUserGroups(user.id, groups);
    return NextResponse.json({ success: true, ...result });
  });
}
