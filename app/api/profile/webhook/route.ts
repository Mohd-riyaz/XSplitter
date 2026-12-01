import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getUserFromRequest } from '@/lib/auth';
import { getWebhookUrl, setWebhookUrl } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ webhookUrl: null });
    return NextResponse.json({ webhookUrl: await getWebhookUrl(user.id) });
  });
}

export async function PATCH(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const url = typeof body.url === 'string' && body.url.startsWith('https://') ? body.url.slice(0, 500) : null;
    await setWebhookUrl(user.id, url);
    return NextResponse.json({ success: true, webhookUrl: url });
  });
}
