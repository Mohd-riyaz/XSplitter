import { dbConfigured, insertLog } from '@/lib/db';

export async function createLog(data: {
  action: string;
  type: 'group' | 'member';
  details: string;
  userId: string;
  status: 'success' | 'pending' | 'failed';
  metadata?: Record<string, unknown>;
}) {
  try {
    if (!dbConfigured()) return;
    await insertLog(data);
  } catch (error) {
    console.error('Logging Error:', error);
  }
}
