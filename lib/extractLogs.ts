import { dbConfigured, extractHistoricalLogs } from '@/lib/db';

type ExtractResult =
  | { success: true; count: number; breakdown: { total: number; groups: number; members: number } }
  | { success: false; error: string };

export async function extractHistoricalLogsFromDb(): Promise<ExtractResult> {
  if (!dbConfigured()) {
    return { success: false, error: 'Database is not configured' };
  }
  try {
    return await extractHistoricalLogs();
  } catch (error) {
    console.error('Fatal error in log extraction:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
