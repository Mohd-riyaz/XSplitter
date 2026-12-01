import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid, notifyUser } from '@/lib/db';
import { requireRole } from '@/lib/permissions';
import { convertAmount, formatCurrency, type CurrencyCode } from '@/utils/currency';

type Ctx = { params: Promise<{ groupId: string }> };

/** Remind a debtor: creates an in-app notification for them (push if subscribed). */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'settle');
    if (!guard.ok) return guard.response;
    const body = await request.json();
    const fromId = String(body?.from ?? '');
    const toId = String(body?.to ?? '');
    const amount = Number(body?.amount ?? 0);
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const from = group.members.find((m) => m.id === fromId);
    const to = group.members.find((m) => m.id === toId);
    if (!from || !to) return badRequest('Unknown members');
    if (!from.claimedBy) return NextResponse.json({ error: `${from.name} hasn't linked an account yet` }, { status: 400 });
    const amt = formatCurrency(convertAmount(amount, group.baseCurrency as CurrencyCode, to.preferredCurrency as CurrencyCode), to.preferredCurrency as CurrencyCode);
    await notifyUser(
      from.claimedBy,
      'settlement.reminder',
      `${to.name} nudged you`,
      `You owe ${to.name} ${amt} in ${group.name}`,
      `/groups/${groupId}`
    );
    return NextResponse.json({ success: true });
  });
}
