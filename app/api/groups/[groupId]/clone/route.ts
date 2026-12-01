import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getUserFromRequest } from '@/lib/auth';
import { cloneGroup, getGroup, isUuid } from '@/lib/db';

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const body = await request.json().catch(() => ({}));
    const src = await getGroup(groupId);
    if (!src) return notFound('Group not found');
    const clone = await cloneGroup(groupId, body.name || `${src.name} (copy)`);
    return NextResponse.json({ success: true, group: clone }, { status: 201 });
  });
}
