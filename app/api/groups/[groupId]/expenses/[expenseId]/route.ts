import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { deleteExpense, getGroup, isUuid, updateExpense } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';
import { broadcastGroupEvent } from '@/lib/notify';
import { convertAmount, validateCurrency, type CurrencyCode } from '@/utils/currency';

type Ctx = { params: Promise<{ groupId: string; expenseId: string }> };

export async function PUT(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID format');
    if (!isUuid(expenseId)) return badRequest('Invalid expense ID format');

    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const user = guard.user;

    const body = await request.json();
    if (body.currency !== undefined) {
      try { validateCurrency(body.currency); } catch { return badRequest('Invalid currency'); }
    }
    const amount = body.amount !== undefined ? Number(body.amount) : undefined;
    if (amount !== undefined && (!Number.isFinite(amount) || amount <= 0)) return badRequest('Invalid amount');

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    let payers: Record<string, number> | null | undefined;
    if (body.payers !== undefined) {
      if (body.payers === null) payers = null;
      else if (typeof body.payers === 'object') {
        const entries = Object.entries(body.payers as Record<string, unknown>)
          .map(([k, v]) => [k, Number(v) || 0] as const)
          .filter(([, v]) => v > 0);
        payers = entries.length ? Object.fromEntries(entries) : null;
      }
    }
    const currency = body.currency ?? undefined;
    const paidBy = body.paidBy !== undefined ? body.paidBy : undefined;

    // refresh the fx snapshot when currency or amount source changed
    let fxRate: number | null | undefined;
    if (body.fxRate !== undefined) fxRate = Number(body.fxRate) > 0 ? Number(body.fxRate) : null;
    else if (currency && currency !== group.baseCurrency) {
      try { fxRate = convertAmount(1, currency as CurrencyCode, group.baseCurrency as CurrencyCode); } catch { fxRate = null; }
    } else if (currency === group.baseCurrency) fxRate = 1;

    const expense = await updateExpense(groupId, expenseId, {
      description: body.description,
      amount,
      currency,
      paidBy,
      payers,
      fxRate,
      category: body.category,
      splitMethod: body.splitMethod,
      customSplit: body.customSplit,
      splitShares: body.splitShares,
      items: Array.isArray(body.items) ? body.items.slice(0, 100) : undefined,
      tags: Array.isArray(body.tags) ? body.tags.map((t: unknown) => String(t).replace(/^#/, '').trim().toLowerCase()).filter(Boolean).slice(0, 12) : undefined,
      pinned: typeof body.pinned === 'boolean' ? body.pinned : undefined,
      excludePayer: body.excludePayer,
      participants: body.participants,
      date: body.date,
    });
    if (!expense) return notFound('Expense not found');

    void broadcastGroupEvent(groupId, user.id, userName(user), 'expense.updated',
      `${expense.description} · ${expense.amount} ${expense.currency}`, `/groups/${groupId}`).catch(() => {});

    return NextResponse.json({ success: true, expense });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID format');
    if (!isUuid(expenseId)) return badRequest('Invalid expense ID format');

    const guard = await requireRole(request, groupId, 'expense.delete');
    if (!guard.ok) return guard.response;
    const user = guard.user;
    const deleted = await deleteExpense(groupId, expenseId);
    if (!deleted) return notFound('Expense not found');

    return NextResponse.json({ success: true, message: 'Expense deleted successfully' });
  });
}
