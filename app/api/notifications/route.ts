import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { listNotifications, markNotificationsRead, unreadCount } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleRoute(async () => {
    const user = await getUser();
    if (!user) return NextResponse.json({ notifications: [], unread: 0 });
    const [notifications, unread] = await Promise.all([
      listNotifications(user.id),
      unreadCount(user.id),
    ]);
    return NextResponse.json({ notifications, unread }, { headers: { 'Cache-Control': 'no-store' } });
  });
}

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const user = await getUser();
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    await markNotificationsRead(user.id, Array.isArray(body.ids) ? body.ids : undefined);
    return NextResponse.json({ success: true });
  });
}
