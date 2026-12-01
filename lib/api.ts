import { NextResponse } from 'next/server';

/**
 * Wraps a route handler: converts "db not configured" into a clean 503 and
 * everything else into a 500, so the app never crashes when env vars are
 * missing (e.g. during a fresh deploy or build preview).
 */
export async function handleRoute(
  fn: () => Promise<NextResponse> | NextResponse
): Promise<NextResponse> {
  try {
    return await fn();
  } catch (error) {
    if (error instanceof Error && error.message.includes('Missing Supabase credentials')) {
      return NextResponse.json(
        {
          error:
            'Database is not configured yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY to .env.local and run supabase/schema.sql.',
        },
        { status: 503 }
      );
    }
    if (error instanceof Error && error.name === 'DuplicateMember') {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error('[api] route error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

export function badRequest(message: string) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export function notFound(message: string) {
  return NextResponse.json({ error: message }, { status: 404 });
}
