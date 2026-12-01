import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { deleteUserData, supabaseAdmin } from '@/lib/db';
import { getUserFromRequest } from '@/lib/auth';

/** DELETE — GDPR-style account deletion. Removes all owned groups (cascading),
 *  memberships links, notifications, push subscriptions and the profile.
 *  Also attempts to delete the auth user (works with a true service-role key). */
export const dynamic = 'force-dynamic';

export async function DELETE(request: Request) {
  return handleRoute(async () => {
    const user = await getUserFromRequest(request);
    if (!user) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });

    const result = await deleteUserData(user.id, user.email);

    // best-effort auth user deletion (needs a real service role key)
    try {
      await supabaseAdmin().auth.admin.deleteUser(user.id);
    } catch { /* publishable keys can't call admin — data is still wiped */ }

    return NextResponse.json({ success: true, ...result });
  });
}
