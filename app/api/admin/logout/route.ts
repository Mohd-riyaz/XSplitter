import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { handleRoute } from '@/lib/api';

export async function POST() {
  return handleRoute(async () => {
    const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
    const store = await cookies();
    store.delete('admin_token');
    return response;
  });
}
