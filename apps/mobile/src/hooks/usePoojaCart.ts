import AsyncStorage from '@react-native-async-storage/async-storage';
import { cartLineFromItem, samagriPurchasable, type CartLine, type SamagriItem } from '@yagnika/shared';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useI18n } from '@/providers/I18nProvider';

const VERSION = 1;
const storageKey = (slug: string) => `yagnika.cart.${slug}`;

type StoredLine = Pick<CartLine, 'itemId' | 'qty' | 'selected' | 'fromPooja'>;
interface Stored {
  v: number;
  lines: StoredLine[];
}

const isStoredLine = (l: unknown): l is StoredLine =>
  !!l && typeof l === 'object' && typeof (l as StoredLine).itemId === 'string' && typeof (l as StoredLine).qty === 'number';

function parse(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Stored;
    if (data?.v !== VERSION || !Array.isArray(data.lines)) return null;
    return { v: VERSION, lines: data.lines.filter(isStoredLine) };
  } catch {
    return null;
  }
}

/** 1 … max */
const clampQty = (qty: number, max: number) => Math.max(1, Math.min(Math.max(1, max), Math.round(qty) || 1));

// Screens editing the same pooja's cart (pooja page, wizard, checkout) stay in step.
const listeners = new Map<string, Set<(raw: string | null) => void>>();
function broadcast(slug: string, raw: string | null) {
  listeners.get(slug)?.forEach((fn) => fn(raw));
}

/** Removes a pooja's saved cart (once an order or a kit booking has been created from it). */
export async function clearStoredCart(slug: string) {
  try {
    await AsyncStorage.removeItem(storageKey(slug));
  } catch {
    // nothing persisted to clear
  }
  broadcast(slug, null);
}

/**
 * The devotee's Samagri cart for one pooja, saved on the device (same shape as the website's).
 *
 * Only ids, quantities and ticks are stored; names, prices and stock limits are always rebuilt from
 * the live catalog (`defaults` from the pooja checklist + `catalog` of available items), so a stale
 * cart never shows an old price, quantities are capped at the stock on hand, and items that became
 * unavailable drop out. Until the devotee edits anything, the cart simply is the pooja default.
 */
export function usePoojaCart(slug: string, defaults: CartLine[], catalog: SamagriItem[]) {
  const { locale } = useI18n();
  const [raw, setRaw] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(storageKey(slug))
      .then((v) => {
        if (active) setRaw(v);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    const fn = (v: string | null) => setRaw(v);
    if (!listeners.has(slug)) listeners.set(slug, new Set());
    listeners.get(slug)!.add(fn);
    return () => {
      active = false;
      listeners.get(slug)?.delete(fn);
    };
  }, [slug]);

  const saved = useMemo(() => parse(raw), [raw]);

  const lines = useMemo<CartLine[]>(() => {
    if (!saved) return defaults;
    const byDefault = new Map(defaults.map((l) => [l.itemId, l]));
    const byCatalog = new Map(catalog.filter(samagriPurchasable).map((i) => [i.id, i]));
    const out: CartLine[] = [];
    const seen = new Set<string>();
    for (const s of saved.lines) {
      if (seen.has(s.itemId)) continue;
      const fromCatalog = byCatalog.get(s.itemId);
      const base = byDefault.get(s.itemId) ?? (fromCatalog ? cartLineFromItem(fromCatalog, 1, locale) : null);
      if (!base || base.maxQty < 1) continue; // no longer sold / out of stock
      seen.add(s.itemId);
      out.push({ ...base, qty: clampQty(s.qty, base.maxQty), selected: !!s.selected });
    }
    // Checklist items introduced after the cart was saved appear unticked so nothing is hidden.
    for (const d of defaults) if (!seen.has(d.itemId)) out.push({ ...d, selected: false });
    return out;
  }, [saved, defaults, catalog, locale]);

  const write = useCallback(
    (next: CartLine[]) => {
      const value = JSON.stringify({
        v: VERSION,
        lines: next.map(({ itemId, qty, selected, fromPooja }) => ({ itemId, qty, selected, fromPooja })),
      } satisfies Stored);
      broadcast(slug, value);
      AsyncStorage.setItem(storageKey(slug), value).catch(() => undefined);
    },
    [slug],
  );

  const update = useCallback(
    (itemId: string, patch: Partial<Pick<CartLine, 'qty' | 'selected'>>) =>
      write(lines.map((l) => (l.itemId === itemId ? { ...l, ...patch, qty: clampQty(patch.qty ?? l.qty, l.maxQty) } : l))),
    [lines, write],
  );

  const add = useCallback(
    (item: SamagriItem, qty = 1) => {
      if (!samagriPurchasable(item)) return;
      const existing = lines.find((l) => l.itemId === item.id);
      if (existing) return update(item.id, { selected: true, qty: existing.selected ? existing.qty + qty : qty });
      write([...lines, cartLineFromItem(item, qty, locale)]);
    },
    [lines, update, write, locale],
  );

  const remove = useCallback((itemId: string) => write(lines.filter((l) => l.itemId !== itemId || l.fromPooja)), [lines, write]);

  const reset = useCallback(() => {
    void clearStoredCart(slug);
  }, [slug]);

  return { lines, loaded, update, add, remove, reset, customised: saved !== null };
}
