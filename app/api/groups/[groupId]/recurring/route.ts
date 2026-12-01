import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addRecurring, getGroup, isUuid, type ApiRecurringFrequency } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';


type Ctx = { params: Promise<{ groupId: string }> };

const FREQUENCIES: ApiRecurringFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const body = await request.json();
    if (!body.description || !body.amount || !body.frequency || !FREQUENCIES.includes(body.frequency)) {
      return badRequest('description, amount and a valid frequency are required');
    }
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    const recurring = await addRecurring(groupId, {
      description: body.description,
      amount: Number(body.amount),
      currency: body.currency || group.baseCurrency,
      paidBy: body.paidBy || '',
      category: body.category || 'Other',
      participants: body.participants || group.members.map((m) => m.id),
      splitMethod: body.splitMethod || 'equal',
      customSplit: body.customSplit,
      splitShares: body.splitShares,
      frequency: body.frequency,
      nextDue: body.nextDue,
    });
    return NextResponse.json({ success: true, recurring }, { status: 201 });
  });
}
