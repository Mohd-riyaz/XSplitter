import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { getGroup, isUuid, supabaseAdmin, votePoll } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';
import { clientIp, rateLimit } from '@/lib/ratelimit';

type Ctx = { params: Promise<{ groupId: string; pollId: string }> };

/** POST {optionIndex} — vote (one vote per user, changeable). Works signed-in or anon (ip-keyed). */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, pollId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(pollId)) return badRequest('Invalid ID');
    if (!rateLimit(`vote:${clientIp(request)}`, 120, 60_000)) {
      return NextResponse.json({ error: 'Too many requests — slow down' }, { status: 429 });
    }
    const group = await getGroup(groupId);
    if (!group) return NextResponse.json({ error: 'Group not found' }, { status: 404 });
    const { data: poll } = await supabaseAdmin().from('polls').select('id').eq('id', pollId).eq('group_id', groupId).maybeSingle();
    if (!poll) return NextResponse.json({ error: 'Poll not found' }, { status: 404 });
    const body = await request.json();
    const optionIndex = Number(body.optionIndex);
    if (!Number.isInteger(optionIndex)) return badRequest('optionIndex required');
    const user = await getUserFromRequest(request);
    const voterKey = user?.id ?? `anon:${clientIp(request)}`;
    const polls = await votePoll(groupId, pollId, voterKey, optionIndex);
    return NextResponse.json({ success: true, polls }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
