'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Booking } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';

/**
 * Keeps a booking row live: realtime UPDATEs on the row, plus a refetch when the tab regains
 * focus or the realtime socket reconnects (covers missed events while backgrounded).
 */
export function useLiveBooking<T extends Booking>(initial: T) {
  const supabase = createClient();
  const [booking, setBooking] = useState<T>(initial);
  const [live, setLive] = useState(false);

  const refetch = useCallback(async () => {
    const { data } = await supabase.from('bookings').select('*').eq('id', initial.id).maybeSingle();
    if (data) setBooking((prev) => ({ ...prev, ...(data as Booking) }));
  }, [initial.id, supabase]);

  useEffect(() => {
    const channel = supabase
      .channel(`booking-${initial.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings', filter: `id=eq.${initial.id}` }, (payload) => {
        setBooking((prev) => ({ ...prev, ...(payload.new as Booking) }));
      })
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void refetch();
      });
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refetch();
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
      void supabase.removeChannel(channel);
    };
  }, [initial.id, refetch, supabase]);

  return { booking, setBooking, refetch, live };
}
