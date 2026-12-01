import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { materializeAllDueRecurring } from '@/lib/db';

/** Vercel Cron target (see vercel.json): materializes due recurring expenses
 *  across ALL groups, so they post even if nobody opens the group.
 *  Auth: CRON_SECRET bearer. */
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const secret = process.env.CRON_SECRET;
    if (secret) {
      const auth = request.headers.get('authorization');
      if (auth !== `Bearer ${secret}`) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }
    const result = await materializeAllDueRecurring();
    return NextResponse.json({ success: true, ...result });
  });
}
