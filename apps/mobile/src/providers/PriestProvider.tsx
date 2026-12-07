import type { Priest } from '@yagnika/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyPriest } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

interface PriestContextValue {
  priest: Priest | null;
  loading: boolean;
  error: string | null;
  /** paid + admin-approved: may see leads and accept bookings */
  active: boolean;
  refresh: () => Promise<Priest | null>;
  setPriest: (p: Priest) => void;
}

const PriestContext = createContext<PriestContextValue | null>(null);

/** The signed-in Pandit's own `priests` row, kept live via realtime (payment / verification flips). */
export function PriestProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [priest, setPriestState] = useState<Priest | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const p = await fetchMyPriest(userId);
      setPriestState(p);
      setError(null);
      return p;
    } catch (e) {
      setError(errorMessage(e));
      return null;
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    setLoading(true);
    void refresh();
  }, [refresh]);

  useRealtime(`priest-self:${userId}`, [{ table: 'priests', event: '*', filter: `id=eq.${userId}` }], () => void refresh(), !!userId);

  const value = useMemo<PriestContextValue>(
    () => ({
      priest,
      loading,
      error,
      active: !!priest && priest.is_verified_paid && priest.verification_status === 'APPROVED',
      refresh,
      setPriest: setPriestState,
    }),
    [priest, loading, error, refresh],
  );

  return <PriestContext.Provider value={value}>{children}</PriestContext.Provider>;
}

export function usePriest(): PriestContextValue {
  const ctx = useContext(PriestContext);
  if (!ctx) throw new Error('usePriest must be used inside <PriestProvider>');
  return ctx;
}
