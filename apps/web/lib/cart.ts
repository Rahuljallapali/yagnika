'use client';

import { useCallback, useMemo, useState } from 'react';
import { CART_MAX_QTY, cartLineFromItem, type CartLine, type SamagriItem } from '@yagnika/shared';
import { useLocalStorage } from '@/lib/storage';
import { useI18n } from '@/lib/i18n/client';

const VERSION = 1;
export const cartStorageKey = (slug: string) => `yagnika.cart.${slug}`;

interface Stored {
  v: number;
  lines: Pick<CartLine, 'itemId' | 'qty' | 'selected' | 'fromPooja'>[];
}

function parse(raw: string | null): Stored | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as Stored;
    if (data?.v !== VERSION || !Array.isArray(data.lines)) return null;
    return data;
  } catch {
    return null;
  }
}

/** Removes a pooja's saved cart (e.g. once an order or kit booking has been created). */
export function clearStoredCart(slug: string) {
  try {
    window.localStorage.removeItem(cartStorageKey(slug));
  } catch {
    // storage unavailable — nothing persisted to clear
  }
  window.dispatchEvent(new Event('yagnika:storage'));
}

/**
 * The devotee's Samagri cart for one pooja, persisted per device in localStorage.
 *
 * Only ids, quantities and ticks are stored; names and prices are always re-read from the current
 * catalog (`defaults` from the pooja checklist + `catalog` of available items), so a stale cart can
 * never show an old price and items that became unavailable silently drop out. Until the devotee
 * edits anything, the cart simply *is* the pooja default.
 */
export function usePoojaCart(slug: string, defaults: CartLine[], catalog: SamagriItem[]) {
  const { locale } = useI18n();
  const [stored, setStored] = useLocalStorage(cartStorageKey(slug));
  // In-memory copy so the cart still works when storage is blocked.
  const [memory, setMemory] = useState<string | null>(null);
  const saved = useMemo(() => parse(stored ?? memory), [stored, memory]);

  const lines = useMemo<CartLine[]>(() => {
    if (!saved) return defaults;
    const byDefault = new Map(defaults.map((l) => [l.itemId, l]));
    const byCatalog = new Map(catalog.map((i) => [i.id, i]));
    const out: CartLine[] = [];
    const seen = new Set<string>();
    for (const s of saved.lines) {
      if (seen.has(s.itemId)) continue;
      const base = byDefault.get(s.itemId) ?? (byCatalog.get(s.itemId) ? cartLineFromItem(byCatalog.get(s.itemId)!, 1, locale) : null);
      if (!base) continue; // no longer sold
      seen.add(s.itemId);
      out.push({ ...base, qty: Math.max(1, Math.min(CART_MAX_QTY, Math.round(s.qty) || 1)), selected: !!s.selected });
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
      setMemory(value);
      setStored(value);
    },
    [setStored],
  );

  const update = useCallback(
    (itemId: string, patch: Partial<Pick<CartLine, 'qty' | 'selected'>>) =>
      write(
        lines.map((l) =>
          l.itemId === itemId ? { ...l, ...patch, qty: Math.max(1, Math.min(CART_MAX_QTY, patch.qty ?? l.qty)) } : l,
        ),
      ),
    [lines, write],
  );

  const add = useCallback(
    (item: SamagriItem, qty = 1) => {
      const existing = lines.find((l) => l.itemId === item.id);
      if (existing) return update(item.id, { selected: true, qty: existing.selected ? existing.qty + qty : qty });
      write([...lines, cartLineFromItem(item, qty, locale)]);
    },
    [lines, update, write, locale],
  );

  const remove = useCallback((itemId: string) => write(lines.filter((l) => l.itemId !== itemId || l.fromPooja)), [lines, write]);

  const reset = useCallback(() => {
    setMemory(null);
    setStored(null);
  }, [setStored]);

  return { lines, update, add, remove, reset, customised: saved !== null };
}
