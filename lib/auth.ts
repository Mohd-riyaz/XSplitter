import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { User } from '@supabase/supabase-js';

/**
 * Returns the signed-in user (from Supabase auth cookies) or null.
 * Works in Server Components and Route Handlers.
 */
export async function getUser(): Promise<User | null> {
  try {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    const cookieStore = await cookies();
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: () => {},
      },
    });
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    return null;
  }
}

/** Route-handler variant: reads the Cookie header from the incoming request. */
export async function getUserFromRequest(request: Request): Promise<User | null> {
  try {
    const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return null;
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () =>
          request.headers
            .get('cookie')
            ?.split(';')
            .map((c) => {
              const idx = c.indexOf('=');
              return { name: c.slice(0, idx).trim(), value: c.slice(idx + 1).trim() };
            })
            .filter((c) => c.name) ?? [],
        setAll: () => {},
      },
    });
    const { data } = await supabase.auth.getUser();
    return data.user ?? null;
  } catch {
    return null;
  }
}

/** Display name for the signed-in user. */
export function userName(user: User): string {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  return (meta?.full_name as string) || (meta?.name as string) || user.email?.split('@')[0] || 'You';
}
