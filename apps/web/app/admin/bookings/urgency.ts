import type { Booking } from '@yagnika/shared';

export interface Urgency {
  level: 'urgent' | 'warn' | 'past';
  label: string;
}

/** How pressing an unassigned booking is (null when it has a Pandit or is closed). */
export function urgencyOf(b: Pick<Booking, 'status' | 'priest_id' | 'scheduled_start' | 'scheduled_end'>, nowMs: number): Urgency | null {
  if (b.status !== 'PENDING' || b.priest_id) return null;
  const start = Date.parse(b.scheduled_start);
  const end = Date.parse(b.scheduled_end);
  if (end <= nowMs) return { level: 'past', label: 'Slot has passed' };
  const hours = (start - nowMs) / 3600000;
  if (hours <= 0) return { level: 'urgent', label: 'Should have started — no Pandit' };
  if (hours < 24) return { level: 'urgent', label: `No Pandit · starts in ${hours < 1 ? `${Math.max(1, Math.round(hours * 60))} min` : `${Math.round(hours)} h`}` };
  const days = Math.round(hours / 24);
  return { level: 'warn', label: `No Pandit · in ${days} day${days === 1 ? '' : 's'}` };
}
