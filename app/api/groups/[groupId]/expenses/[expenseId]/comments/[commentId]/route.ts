import { NextResponse } from 'next/server';
import { badRequest, handleRoute } from '@/lib/api';
import { deleteComment, isUuid } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; expenseId: string; commentId: string }> };

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, commentId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(commentId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.delete');
    if (!guard.ok) return guard.response;
    await deleteComment(groupId, commentId);
    return NextResponse.json({ success: true });
  });
}
