import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { listLogActions, listLogs } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: Request) {
  return handleRoute(async () => {
    const action = new URL(request.url).searchParams.get('action') || undefined;
    const [logs, actions] = await Promise.all([listLogs(action), listLogActions()]);

    const formattedLogs = logs.map((log) => ({
      id: log.id,
      action: log.action,
      type: log.type,
      details: log.details,
      userId: log.user_id,
      timestamp: log.timestamp,
      status: log.status,
    }));

    return NextResponse.json(
      { logs: formattedLogs, actions },
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      }
    );
  });
}
