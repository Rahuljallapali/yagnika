import { runDaily } from '@/lib/notify/jobs';
import { handleNotifyRun } from '@/lib/notify/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Daily at 08:00 IST (pg_cron): family-date, booking and festival reminders. */
export function POST() {
  return handleNotifyRun('daily', '20 hours', runDaily);
}
