import { NextResponse } from 'next/server';
import { badRequest, handleRoute, notFound } from '@/lib/api';
import { getGroup, isUuid, setGroupCover, supabaseAdmin } from '@/lib/db';
import { requireRole } from '@/lib/permissions';

type Ctx = { params: Promise<{ groupId: string }> };

const MAX_BYTES = 5 * 1024 * 1024;

/** Upload a group cover photo (stored in the public receipts bucket under covers/). */
export async function POST(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    const group = await getGroup(groupId);
    if (!group) return notFound('Group not found');

    const form = await request.formData();
    const file = form.get('file');
    if (!(file instanceof File)) return badRequest('Attach an image as "file"');
    if (file.size > MAX_BYTES) return badRequest('Image too large (max 5 MB)');
    if (!/^image\//.test(file.type)) return badRequest('Only images are allowed');

    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = `covers/${groupId}/${crypto.randomUUID()}.${ext}`;
    const buf = Buffer.from(await file.arrayBuffer());
    const sb = supabaseAdmin();
    const { error: upErr } = await sb.storage.from('receipts').upload(path, buf, { contentType: file.type, upsert: true });
    if (upErr) throw upErr;
    const { data: pub } = sb.storage.from('receipts').getPublicUrl(path);
    await setGroupCover(groupId, pub.publicUrl);
    return NextResponse.json({ success: true, coverUrl: pub.publicUrl });
  });
}

export async function DELETE(request: Request, ctx: Ctx) {
  return handleRoute(async () => {
    const { groupId } = await ctx.params;
    if (!isUuid(groupId)) return badRequest('Invalid group ID');
    const guard = await requireRole(request, groupId, 'group.edit');
    if (!guard.ok) return guard.response;
    await setGroupCover(groupId, null);
    return NextResponse.json({ success: true });
  });
}
