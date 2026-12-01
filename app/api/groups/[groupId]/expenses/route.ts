import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addExpense, getGroup, isUuid } from '@/lib/db';
import { broadcastGroupEvent } from '@/lib/notify';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';

import { createLog } from '@/lib/logger';
import { convertAmount, validateCurrency, type CurrencyCode } from '@/utils/currency';

type Ctx = { params: Promise<{ groupId: string }> };

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const expenseData = await request.json();

    if (
      !expenseData.description ||
      !expenseData.amount ||
      !expenseData.currency ||
      !expenseData.paidBy ||
      !expenseData.category
    ) {
      return badRequest('Missing required fields');
    }

    try {
      validateCurrency(expenseData.currency);
    } catch {
      return badRequest('Invalid currency');
    }

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    // multi-payer: payers = { memberId: amount } in expense currency; paidBy = primary payer
    let payers: Record<string, number> | null = null;
    if (expenseData.payers && typeof expenseData.payers === 'object') {
      const entries = Object.entries(expenseData.payers as Record<string, unknown>)
        .map(([k, v]): [string, number] => [k, Number(v) || 0])
        .filter(([, v]) => v > 0);
      payers = entries.length > 0 ? Object.fromEntries(entries) : null;
    }
    const paidBy = expenseData.paidBy || (payers ? Object.keys(payers)[0] : '');
    if (!paidBy) return badRequest('Missing required fields');

    // snapshot the fx rate (expense currency → group base) so history stays accurate
    let fxRate: number | null = Number(expenseData.fxRate) > 0 ? Number(expenseData.fxRate) : null;
    if (!fxRate) {
      try {
        fxRate = expenseData.currency === group.baseCurrency
          ? 1
          : convertAmount(1, expenseData.currency as CurrencyCode, group.baseCurrency as CurrencyCode);
      } catch { fxRate = null; }
    }

    // approval flow: in require-approval groups, plain members' expenses start pending
    const status: 'pending' | 'approved' =
      group.requireApproval && guard.role === 'member' ? 'pending' : 'approved';

    const expense = await addExpense(groupId, {
      description: expenseData.description,
      amount: Number(expenseData.amount),
      currency: expenseData.currency,
      paidBy,
      payers,
      fxRate,
      items: Array.isArray(expenseData.items) ? expenseData.items.slice(0, 100) : null,
      tags: Array.isArray(expenseData.tags) ? expenseData.tags.map((t: unknown) => String(t).replace(/^#/, '').trim().toLowerCase()).filter(Boolean).slice(0, 12) : [],
      pinned: expenseData.pinned === true,
      status,
      category: expenseData.category,
      splitMethod: expenseData.splitMethod || 'equal',
      customSplit: expenseData.customSplit,
      splitShares: expenseData.splitShares,
      excludePayer: expenseData.excludePayer,
      date: expenseData.date || new Date().toISOString(),
      participants:
        expenseData.participants || group.members.map((m) => m.id),
    });

    void broadcastGroupEvent(groupId, user.id, userName(user),
      status === 'pending' ? 'expense.pending' : 'expense.added',
      `${expense.description} · ${expense.amount} ${expense.currency}${status === 'pending' ? ' (awaiting approval)' : ''}`, `/groups/${groupId}`).catch(() => {});

    await createLog({
      action: 'Expense Added',
      type: 'group',
      details: `Added expense "${expense.description}" to group "${group.name}"`,
      userId: expense.paidBy,
      status: 'success',
      metadata: { groupId, expenseId: expense.id, amount: expense.amount, currency: expense.currency },
    });

    return NextResponse.json({ success: true, expense }, { status: 201 });
  });
}

export async function GET(_request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    return NextResponse.json({ success: true, data: group.expenses });
  });
}
