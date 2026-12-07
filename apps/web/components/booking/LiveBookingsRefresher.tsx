'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

/**
 * Re-renders the current server page when any matching booking row changes (realtime), so list
 * pages stay live without client-side data duplication.
 */
export function LiveBookingsRefresher({ filter }: { filter: string }) {
  const router = useRouter();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`bookings-list-${filter}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bookings', filter }, () => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => router.refresh(), 400);
      })
      .subscribe();
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [filter, router]);

  return null;
}
