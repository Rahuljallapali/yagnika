import { runHourly } from '@/lib/notify/jobs';
import { handleNotifyRun } from '@/lib/notify/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Every hour at :30 UTC = the top of each IST hour (pg_cron): reminders for whoever chose this hour. */
export function POST() {
  return handleNotifyRun('hourly', '45 minutes', runHourly);
}
