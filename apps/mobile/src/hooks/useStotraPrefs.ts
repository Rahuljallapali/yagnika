import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

const FAV_KEY = 'yagnika:stotra-favourites';
const SIZE_KEY = 'yagnika:stotra-text-size';

export const TEXT_SIZES = [16, 18, 20, 23, 26, 30] as const;
const DEFAULT_SIZE_INDEX = 2;

/** Tiny shared store so every screen sees the same favourites / text size. */
interface Prefs {
  favourites: ReadonlySet<string>;
  sizeIndex: number;
}
let prefs: Prefs = { favourites: new Set(), sizeIndex: DEFAULT_SIZE_INDEX };
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
const snapshot = () => prefs;

async function load() {
  if (loaded) return;
  loaded = true;
  try {
    const [fav, size] = await Promise.all([AsyncStorage.getItem(FAV_KEY), AsyncStorage.getItem(SIZE_KEY)]);
    const list: unknown = fav ? JSON.parse(fav) : [];
    const n = Number(size);
    prefs = {
      favourites: new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : []),
      sizeIndex: size !== null && Number.isInteger(n) && n >= 0 && n < TEXT_SIZES.length ? n : DEFAULT_SIZE_INDEX,
    };
    emit();
  } catch {
    // unreadable storage — keep defaults
  }
}

export function useStotraPrefs() {
  const state = useSyncExternalStore(subscribe, snapshot, snapshot);
  useEffect(() => {
    void load();
  }, []);

  const toggleFavourite = useCallback((slug: string) => {
    const next = new Set(prefs.favourites);
    if (next.has(slug)) next.delete(slug);
    else next.add(slug);
    prefs = { ...prefs, favourites: next };
    emit();
    void AsyncStorage.setItem(FAV_KEY, JSON.stringify([...next])).catch(() => undefined);
  }, []);

  const changeSize = useCallback((delta: number) => {
    const sizeIndex = Math.min(TEXT_SIZES.length - 1, Math.max(0, prefs.sizeIndex + delta));
    prefs = { ...prefs, sizeIndex };
    emit();
    void AsyncStorage.setItem(SIZE_KEY, String(sizeIndex)).catch(() => undefined);
  }, []);

  return { favourites: state.favourites, sizeIndex: state.sizeIndex, textSize: TEXT_SIZES[state.sizeIndex], toggleFavourite, changeSize };
}
