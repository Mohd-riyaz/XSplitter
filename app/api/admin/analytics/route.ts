import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { getAnalytics, type AnalyticsFilter } from '@/lib/db';

export const dynamic = 'force-dynamic';

const FILTERS: AnalyticsFilter[] = ['week', 'month', 'year', 'all'];

export async function GET(request: Request) {
  return handleRoute(async () => {
    const { searchParams } = new URL(request.url);
    const raw = searchParams.get('filter') || 'all';
    const filter = (FILTERS as string[]).includes(raw) ? (raw as AnalyticsFilter) : 'all';

    const data = await getAnalytics(filter);

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store' },
    });
  });
}
