import { useCallback, useEffect, useRef, useState, type DependencyList } from 'react';

import type { Page } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

/**
 * Offset-paginated list for infinite scroll: reloads from the first page whenever `deps` change
 * (filters, tab), appends with `loadMore()`, ignores responses for stale filters.
 */
export function usePaged<T>(fetchPage: (offset: number, limit: number) => Promise<Page<T>>, deps: DependencyList, pageSize = 15, enabled = true) {
  const [rows, setRows] = useState<T[]>([]);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fnRef = useRef(fetchPage);
  fnRef.current = fetchPage;
  const generation = useRef(0);
  const busy = useRef(false);

  const loadFirst = useCallback(
    async (mode: 'initial' | 'refresh') => {
      const gen = ++generation.current;
      busy.current = true;
      if (mode === 'initial') setLoading(true);
      else setRefreshing(true);
      try {
        const page = await fnRef.current(0, pageSize);
        if (gen !== generation.current) return;
        setRows(page.rows);
        setCount(page.count);
        setError(null);
      } catch (e) {
        if (gen === generation.current) setError(errorMessage(e));
      } finally {
        if (gen === generation.current) {
          busy.current = false;
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [pageSize],
  );

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    void loadFirst('initial');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, loadFirst, ...deps]);

  const hasMore = rows.length < count;

  const loadMore = useCallback(async () => {
    if (busy.current || !hasMore) return;
    const gen = generation.current;
    busy.current = true;
    setLoadingMore(true);
    try {
      const page = await fnRef.current(rows.length, pageSize);
      if (gen !== generation.current) return;
      setRows((prev) => [...prev, ...page.rows]);
      setCount(page.count);
    } catch (e) {
      if (gen === generation.current) setError(errorMessage(e));
    } finally {
      if (gen === generation.current) {
        busy.current = false;
        setLoadingMore(false);
      }
    }
  }, [hasMore, rows.length, pageSize]);

  const refresh = useCallback(() => loadFirst('refresh'), [loadFirst]);

  return { rows, count, loading, loadingMore, refreshing, error, hasMore, loadMore, refresh, setRows };
}
