import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';

export async function proxy(request: NextRequest) {
  // Refresh Supabase auth session cookies on every request
  const response = await updateSession(request);

  // Protect admin pages (API routes handle their own auth checks)
  if (request.nextUrl.pathname.startsWith('/admin')) {
    if (
      request.nextUrl.pathname === '/admin/login' ||
      request.nextUrl.pathname.startsWith('/api/admin')
    ) {
      return response;
    }
    const adminToken = request.cookies.get('admin_token');
    if (!adminToken || adminToken.value !== 'authenticated') {
      const url = new URL('/admin/login', request.url);
      return NextResponse.redirect(url);
    }
  }

  return response;
}

export default proxy;

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|logo|manifest.json|sw.js|apple-touch-icon).*)'],
};
