import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getUserFromRequest } from '@/lib/auth';
import { savePushSubscription, deletePushSubscription } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await request.json();
    if (!body?.endpoint || !body?.keys?.p256dh || !body?.keys?.auth) {
      return NextResponse.json({ error: 'Invalid subscription' }, { status: 400 });
    }
    await savePushSubscription(user.id, body.endpoint, { p256dh: body.keys.p256dh, auth: body.keys.auth });
    return NextResponse.json({ success: true });
  });
}

export async function DELETE(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    if (body?.endpoint) await deletePushSubscription(body.endpoint);
    return NextResponse.json({ success: true });
  });
}
