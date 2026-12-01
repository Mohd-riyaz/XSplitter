import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { upsertProfile } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const { email, password, fullName } = await request.json();
    if (!email || !password || String(password).length < 6) {
      return NextResponse.json({ error: 'Email and a 6+ character password are required' }, { status: 400 });
    }
    const supabase = await createClient();
    const origin = new URL(request.url).origin;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${origin}/auth/callback`, data: { full_name: fullName || '' } },
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    if (data.user) {
      try { await upsertProfile(data.user.id, fullName || email.split('@')[0]); } catch { /* profile best-effort */ }
    }
    return NextResponse.json({
      success: true,
      needsConfirmation: !data.session,
      session: data.session ? { access_token: data.session.access_token } : null,
    });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Signup failed' }, { status: 500 });
  }
}
