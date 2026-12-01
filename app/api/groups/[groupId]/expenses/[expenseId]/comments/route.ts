import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { addComment, getGroup, isUuid, listComments, mentionUserIds, notifyUser } from '@/lib/db';
import { userName } from '@/lib/auth';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; expenseId: string }> };

export async function GET(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    return NextResponse.json({ comments: await listComments(groupId, expenseId) });
  });
}

export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;
    const body = await request.json();
    const text = String(body?.text ?? '').trim().slice(0, 500);
    if (!text) return badRequest('Comment text required');
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    if (!group.expenses.some((e) => e.id === expenseId)) return notFound('Expense not found');
    const comment = await addComment(groupId, expenseId, userName(guard.user), text);

    // @mentions → notify the mentioned members' accounts
    try {
      const mentions = await mentionUserIds(groupId, text);
      for (const m of mentions) {
        if (m.userId === guard.user.id) continue;
        await notifyUser(m.userId, 'comment.mention', userName(guard.user),
          `mentioned you in "${group.name}": ${text.slice(0, 120)}`, `/groups/${groupId}`);
      }
    } catch { /* mentions are best-effort */ }

    return NextResponse.json({ success: true, comment }, { status: 201 });
  });
}
