import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { isUuid, restoreExpense } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; expenseId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.delete');
    if (!guard.ok) return guard.response;
    await restoreExpense(groupId, expenseId);
    return NextResponse.json({ success: true });
  });
}
