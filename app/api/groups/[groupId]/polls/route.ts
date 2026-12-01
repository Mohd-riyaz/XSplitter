import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { createPoll, getGroup, isUuid, listPolls } from '@/lib/db';
import { getUserFromRequest, userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { clientIp, rateLimit } from '@/lib/ratelimit';

type Ctx = { params: Promise<{ groupId: string }> };

/** GET — list polls with vote tallies. voterKey = user id (signed in) or ip (anon). */
export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const user = await getUserFromRequest(request);
    const voterKey = user?.id ?? `anon:${clientIp(request)}`;
    const polls = await listPolls(groupId, voterKey);
    return NextResponse.json({ polls }, { headers: { 'Cache-Control': 'no-store' } });
  });
}

/** POST — create a poll (any member). */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    if (!rateLimit(`mut:${clientIp(request)}`, 60, 60_000)) {
      return NextResponse.json({ error: 'Too many requests — slow down' }, { status: 429 });
    }
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const body = await request.json();
    const question = String(body.question ?? '').trim();
    const options = Array.isArray(body.options) ? body.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 8) : [];
    if (!question || options.length < 2) return badRequest('A question and at least 2 options are required');
    const poll = await createPoll(groupId, question, options, userName(guard.user));
    return NextResponse.json({ success: true, poll }, { status: 201 });
  });
}
