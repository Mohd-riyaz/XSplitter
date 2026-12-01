import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import {
  addSettlement, getGroup, getMemberByUser, getMembership, getMoneyRequest, isUuid, resolveMoneyRequest,
} from '@/lib/db';
import { getUserFromRequest, userName } from '@/lib/auth';
import { broadcastGroupEvent } from '@/lib/notify';

type Ctx = { params: Promise<{ groupId: string; requestId: string }> };

/** POST { action: 'approve' | 'decline' | 'pay' }.
 *  Only the asked member (or an admin/owner) may resolve. 'pay' also records
 *  a settlement from the asked member → requester. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, requestId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(requestId)) return badRequest('Invalid ID format');

    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required for this action' }, { status: 401 });

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const req = await getMoneyRequest(groupId, requestId);
    if (!req || req.status !== 'pending') return notFound('Request not found or already resolved');

    const role = !group.ownerId ? 'admin' as const : await getMembership(groupId, user.id, user.email);
    const meMember = await getMemberByUser(groupId, user.id, user.email);
    const isTarget = !!meMember && meMember.id === req.to;
    const isAdmin = role === 'owner' || role === 'admin';
    if (!isTarget && !isAdmin) {
      return NextResponse.json({ error: 'Only the requested member or a group admin can resolve this' }, { status: 403 });
    }

    const body = await request.json();
    const action = body.action as string;
    if (!['approve', 'decline', 'pay'].includes(action)) return badRequest('Invalid action');

    let settlementId: string | null = null;
    if (action === 'pay') {
      const st = await addSettlement(groupId, {
        from: req.to,
        to: req.from,
        amount: req.amount,
        currency: req.currency,
        note: req.note || 'Money request payment',
      });
      settlementId = st.id;
    }

    const status: 'approved' | 'declined' | 'paid' =
      action === 'pay' ? 'paid' : action === 'approve' ? 'approved' : 'declined';
    const resolved = await resolveMoneyRequest(groupId, requestId, status, settlementId);
    if (!resolved) return notFound('Request not found or already resolved');

    void broadcastGroupEvent(groupId, user.id, userName(user), `request.${resolved.status}`,
      `${req.amount} ${req.currency}`, `/groups/${groupId}`).catch(() => {});

    return NextResponse.json({ success: true, request: resolved });
  });
}
