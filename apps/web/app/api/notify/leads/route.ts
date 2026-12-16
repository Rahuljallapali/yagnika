import { runLeads } from '@/lib/notify/jobs';
import { handleNotifyRun } from '@/lib/notify/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/** Every 5 minutes (pg_cron): new-job alerts for Pandits. */
export function POST() {
  return handleNotifyRun('leads', '2 minutes', runLeads);
}
