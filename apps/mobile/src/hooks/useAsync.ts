import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

import { errorMessage } from '@/lib/errors';

export interface AsyncState<T> {
  data: T | undefined;
  error: string | null;
  /** first load (no data yet) */
  loading: boolean;
  /** a user-triggered reload (pull to refresh) */
  refreshing: boolean;
  reload: (opts?: { silent?: boolean }) => Promise<void>;
  setData: (updater: T | ((prev: T | undefined) => T)) => void;
}

/**
 * Minimal data loader: runs `fn` when `deps` change, ignores stale responses, and exposes
 * `reload` for pull-to-refresh and realtime-triggered refetches.
 */
export function useAsync<T>(fn: () => Promise<T>, deps: DependencyList, enabled = true): AsyncState<T> {
  const [data, setDataState] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(enabled);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const requestId = useRef(0);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const run = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    const id = ++requestId.current;
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      const result = await fnRef.current();
      if (!mounted.current || id !== requestId.current) return;
      setDataState(result);
      setError(null);
    } catch (e) {
      if (!mounted.current || id !== requestId.current) return;
      setError(errorMessage(e));
    } finally {
      if (mounted.current && id === requestId.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void run('initial');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, run, ...deps]);

  const reload = useCallback((opts?: { silent?: boolean }) => run(opts?.silent ? 'silent' : 'refresh'), [run]);

  const setData = useCallback((updater: T | ((prev: T | undefined) => T)) => {
    setDataState((prev) => (typeof updater === 'function' ? (updater as (p: T | undefined) => T)(prev) : updater));
  }, []);

  return { data, error, loading, refreshing, reload, setData };
}
