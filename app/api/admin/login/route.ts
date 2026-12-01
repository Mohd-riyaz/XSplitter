import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { handleRoute } from '@/lib/api';

export async function POST(request: Request) {
  return handleRoute(async () => {
    const { username, password } = await request.json();

    if (
      username === process.env.ADMIN_USERNAME &&
      password === process.env.ADMIN_PASSWORD
    ) {
      const response = NextResponse.json({ success: true, message: 'Login successful' });
      const store = await cookies();
      store.set('admin_token', 'authenticated', {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 60 * 60 * 24, // 24 hours
        path: '/',
      });
      return response;
    }

    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
  });
}
