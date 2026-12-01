import { NextResponse } from 'next/server';
import { getUser, userName } from '@/lib/auth';
import { getProfile } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await getUser();
  if (!user) return NextResponse.json({ user: null });
  const profile = await getProfile(user.id).catch(() => null);
  return NextResponse.json({
    user: {
      id: user.id,
      email: user.email,
      name: profile?.full_name || userName(user),
      isAdmin: profile?.is_admin ?? false,
    },
  });
}
