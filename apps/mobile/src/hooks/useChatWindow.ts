import { bookingChatOpen } from '@yagnika/shared';
import { useEffect, useState } from 'react';

import { useRealtime } from './useRealtime';

/**
 * Whether the devotee ↔ Pandit chat can be written to right now (shared bookingChatOpen, which
 * mirrors the RLS rule). Re-checked on every booking update and once a minute for the grace period.
 */
export function useChatWindow(
  bookingId: string,
  booking: { priest_id: string | null; status: string; scheduled_end: string } | null,
  onBookingChange: () => void,
): boolean {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  useRealtime(`chat-window:${bookingId}`, [{ table: 'bookings', event: 'UPDATE', filter: `id=eq.${bookingId}` }], onBookingChange);
  return !!booking && bookingChatOpen(booking, now);
}
