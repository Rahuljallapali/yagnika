import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { useRealtime } from './useRealtime';
import { fetchSupportUnread } from '@/lib/api';

/** Support conversations with a reply the user hasn't read (support_unread_count), kept live. */
export function useSupportUnread(userId: string | null | undefined): number {
  const [count, setCount] = useState(0);
  const load = useCallback(() => {
    if (!userId) return;
    fetchSupportUnread()
      .then(setCount)
      .catch(() => undefined);
  }, [userId]);

  useEffect(load, [load]);
  useFocusEffect(load);
  useRealtime(`support-unread:${userId}`, [{ table: 'support_threads', event: '*', filter: `user_id=eq.${userId}` }], load, !!userId);
  return count;
}
