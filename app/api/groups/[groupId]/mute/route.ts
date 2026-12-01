import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isGroupMuted, isUuid, setGroupMute } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

type Ctx = { params: Promise<{ groupId: string }> };

/** GET — is the current user muted in this group? */
export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ muted: false });
    return NextResponse.json({ muted: await isGroupMuted(user.id, groupId) });
  });
}

/** POST { muted: boolean } — toggle per-group notification mute. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const body = await request.json();
    const muted = !!body.muted;
    await setGroupMute(user.id, groupId, muted);
    return NextResponse.json({ success: true, muted });
  });
}
