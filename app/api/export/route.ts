import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { exportUserGroups } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

/** GET — download a full JSON backup of everything the signed-in user owns
 *  or is a claimed member of (groups, members, expenses, settlements,
 *  recurring, money requests). Restore via POST /api/import/account. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const groups = await exportUserGroups(user.id);
    const payload = {
      app: 'xsplitter',
      version: 1,
      exportedAt: new Date().toISOString(),
      groups,
    };
    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="xsplitter-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  });
}
