import { localized, type Locale, type PlatformSettings, type PoojaCategory, type SamagriItem } from '@yagnika/shared';

import { useAsync } from './useAsync';
import { fetchCategories, fetchPoojas, fetchPublicOffers, fetchSamagriCatalog, fetchSettings, type PoojaWithCategory, type PublicOffer } from '@/lib/api';

export interface Catalog {
  poojas: PoojaWithCategory[];
  categories: PoojaCategory[];
  settings: PlatformSettings;
}

const TTL_MS = 5 * 60 * 1000;

/** A tiny shared cache: one in-flight request, reused across screens for TTL_MS. */
function cached<T>(load: () => Promise<T>) {
  let entry: { at: number; value: Promise<T> } | null = null;
  return {
    get(force = false): Promise<T> {
      if (!force && entry && Date.now() - entry.at < TTL_MS) return entry.value;
      const value = load();
      entry = { at: Date.now(), value };
      value.catch(() => {
        if (entry?.value === value) entry = null; // failures are not cached
      });
      return value;
    },
    clear() {
      entry = null;
    },
  };
}

const catalogCache = cached(async (): Promise<Catalog> => {
  const [poojas, categories, settings] = await Promise.all([fetchPoojas(), fetchCategories(), fetchSettings()]);
  return { poojas, categories, settings };
});
const samagriCache = cached(fetchSamagriCatalog);
const settingsCache = cached(fetchSettings);

/** Platform settings only (support email, helpline, fees) — readable before sign-in. */
export function useSettings() {
  return useAsync<PlatformSettings>(() => settingsCache.get(), []);
}

/** Fetches settings through the shared cache (for non-hook code such as receipts). */
export const getCachedSettings = () => settingsCache.get();
const offersCache = cached(fetchPublicOffers);

/** Poojas + categories + platform settings, shared across screens with a short cache. */
export function useCatalog() {
  const state = useAsync(() => catalogCache.get(), []);
  return {
    ...state,
    reload: async () => {
      catalogCache.clear();
      await state.reload();
    },
  };
}

/** Everything the Samagri shop sells right now. `refresh()` re-reads stock (e.g. after OUT_OF_STOCK). */
export function useSamagriCatalog() {
  const state = useAsync<SamagriItem[]>(() => samagriCache.get(), []);
  return {
    ...state,
    refresh: async () => {
      samagriCache.clear();
      await state.reload({ silent: true });
    },
  };
}

/** Live public offers ("Offers for you"); an empty list when offers cannot be loaded. */
export function useOffers() {
  const state = useAsync<PublicOffer[]>(() => offersCache.get(), []);
  return {
    ...state,
    reload: async () => {
      offersCache.clear();
      await state.reload({ silent: true });
    },
  };
}

/** Pooja ids whose name (in any language), Sanskrit name or deity contains `text`. */
export function poojaIdsMatching(poojas: PoojaWithCategory[], text: string): string[] {
  const q = text.trim().toLowerCase();
  if (q.length < 2) return [];
  const langs: Locale[] = ['en', 'te', 'hi'];
  return poojas
    .filter((p) =>
      [...langs.map((l) => localized(p, 'name', l)), p.name_sanskrit ?? '', ...langs.map((l) => localized(p, 'deity', l))].some((s) =>
        String(s).toLowerCase().includes(q),
      ),
    )
    .map((p) => p.id);
}
