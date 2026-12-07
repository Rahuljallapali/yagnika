import type { RealtimePostgresChangesPayload } from '@supabase/supabase-js';
import { useEffect, useRef } from 'react';

import { supabase } from '@/lib/supabase';

export interface ChangeSubscription {
  table: string;
  event: 'INSERT' | 'UPDATE' | 'DELETE' | '*';
  /** PostgREST-style filter, e.g. `id=eq.<uuid>` */
  filter?: string;
}

type Payload = RealtimePostgresChangesPayload<Record<string, unknown>>;

let channelSeq = 0;

/**
 * Subscribes to Postgres changes (RLS-filtered by Supabase Realtime) for the lifetime of the
 * component. `onChange` may change every render; only `key` + `enabled` re-subscribe.
 */
export function useRealtime(key: string, subscriptions: ChangeSubscription[], onChange: (payload: Payload) => void, enabled = true) {
  const handler = useRef(onChange);
  handler.current = onChange;
  const subsKey = JSON.stringify(subscriptions);

  useEffect(() => {
    if (!enabled) return;
    const subs = JSON.parse(subsKey) as ChangeSubscription[];
    const channel = supabase.channel(`${key}:${++channelSeq}`);
    for (const s of subs) {
      // The per-event overloads of `.on` only accept a literal event; '*' is the widest one.
      channel.on(
        'postgres_changes',
        { event: s.event as '*', schema: 'public', table: s.table, ...(s.filter ? { filter: s.filter } : {}) },
        (payload: Payload) => handler.current(payload),
      );
    }
    channel.subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [key, subsKey, enabled]);
}
