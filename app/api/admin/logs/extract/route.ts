import { NextResponse } from 'next/server';
import { handleRoute } from '@/lib/api';
import { extractHistoricalLogsFromDb } from '@/lib/extractLogs';

export async function POST() {
  return handleRoute(async () => {
    const result = await extractHistoricalLogsFromDb();

    if (!result.success) {
      return NextResponse.json({ success: false, error: result.error }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      count: result.count,
      breakdown: result.breakdown,
    });
  });
}
