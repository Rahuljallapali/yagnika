import { runEvents } from '@/lib/notify/events';
import { handleNotifyRun } from '@/lib/notify/route';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

/**
 * Booking updates, chat, orders, support, Pandit approval and payouts. Pinged by the database right
 * after each event (pg_net), with a five-minute pg_cron fallback. Each event is claimed once.
 */
export function POST() {
  return handleNotifyRun('events', null, runEvents);
}
