import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid, setExpenseReceipt, supabaseAdmin } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string; expenseId: string }> };

const MAX_BYTES = 8 * 1024 * 1024;

/** Upload a receipt photo to Supabase Storage and attach it to the expense. */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.add');
    if (!guard.ok) return guard.response;

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return badRequest('Attach an image as "file"');
    if (file.size > MAX_BYTES) return badRequest('Image too large (max 8 MB)');
    if (!/^image\//.test(file.type)) return badRequest('Only images are allowed');

    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');
    if (!group.expenses.some((e) => e.id === expenseId)) return notFound('Expense not found');

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `${groupId}/${expenseId}/${crypto.randomUUID()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const sb = supabaseAdmin();
    const { error: upErr } = await sb.storage.from('receipts').upload(path, buf, {
      contentType: file.type,
      upsert: true,
    });
    if (upErr) throw upErr;
    const { data: pub } = sb.storage.from('receipts').getPublicUrl(path);
    await setExpenseReceipt(groupId, expenseId, pub.publicUrl);
    return NextResponse.json({ success: true, receiptUrl: pub.publicUrl });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId, expenseId } = await ctx.params;
    if (!isUuid(groupId) || !isUuid(expenseId)) return badRequest('Invalid ID');
    const guard = await requireRole(request, groupId, 'expense.delete');
    if (!guard.ok) return guard.response;
    await setExpenseReceipt(groupId, expenseId, null);
    return NextResponse.json({ success: true });
  });
}
