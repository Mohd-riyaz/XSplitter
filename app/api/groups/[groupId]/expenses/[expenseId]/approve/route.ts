import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { approveExpense, isUuid } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';

type Ctx = { params: Promise<{ groupId: string; expenseId: string }> };

/** POST — approve a pending expense. Admin+ only. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.delete'); // admin+
    if (!guard.ok) return guard.response;
    const expense = await approveExpense(groupId, expenseId);
    if (!expense) return notFound('No pending expense with this ID');
    void broadcastGroupEvent(groupId, guard.user.id, userName(guard.user), 'expense.approved',
      `${expense.description} · ${expense.amount} ${expense.currency}`, `/groups/${groupId}`).catch(() => {});
    return NextResponse.json({ success: true, expense });
  });
}
