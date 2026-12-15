'use client';

import { useCallback, useMemo } from 'react';
import { useLocalStorage } from '@/lib/storage';

const FAV_KEY = 'yagnika:stotra-favourites';
const SIZE_KEY = 'yagnika:stotra-text-size';

export const TEXT_SIZES = [16, 18, 20, 23, 26, 30] as const;
const DEFAULT_SIZE_INDEX = 2;

/** Favourite stotra slugs, kept on this device. */
export function useStotraFavourites() {
  const [raw, setRaw] = useLocalStorage(FAV_KEY);
  const favourites = useMemo(() => {
    try {
      const v: unknown = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
    } catch {
      return new Set<string>();
    }
  }, [raw]);
  const toggle = useCallback(
    (slug: string) => {
      const next = new Set(favourites);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      setRaw(JSON.stringify([...next]));
    },
    [favourites, setRaw],
  );
  return { favourites, toggle };
}

/** Reader text size (index into TEXT_SIZES), kept on this device. */
export function useStotraTextSize() {
  const [raw, setRaw] = useLocalStorage(SIZE_KEY);
  const n = Number(raw);
  const index = raw !== null && Number.isInteger(n) && n >= 0 && n < TEXT_SIZES.length ? n : DEFAULT_SIZE_INDEX;
  const change = useCallback((delta: number) => setRaw(String(Math.min(TEXT_SIZES.length - 1, Math.max(0, index + delta)))), [index, setRaw]);
  return { index, px: TEXT_SIZES[index], change };
}
