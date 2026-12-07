'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';

/** Re-renders the current server page when matching samagri_orders rows change (realtime). */
export function LiveOrdersRefresher({ filter }: { filter?: string }) {
  const router = useRouter();
  const timer = useRef<number | null>(null);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`samagri-orders-${filter ?? 'all'}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'samagri_orders', ...(filter ? { filter } : {}) }, () => {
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
