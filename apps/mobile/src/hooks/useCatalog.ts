import type { PlatformSettings, PoojaCategory } from '@yagnika/shared';

import { useAsync } from './useAsync';
import { fetchCategories, fetchPoojas, fetchSettings, type PoojaWithCategory } from '@/lib/api';

export interface Catalog {
  poojas: PoojaWithCategory[];
  categories: PoojaCategory[];
  settings: PlatformSettings;
}

let cache: { at: number; value: Catalog } | null = null;
const TTL_MS = 5 * 60 * 1000;

async function loadCatalog(force: boolean): Promise<Catalog> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const [poojas, categories, settings] = await Promise.all([fetchPoojas(), fetchCategories(), fetchSettings()]);
  cache = { at: Date.now(), value: { poojas, categories, settings } };
  return cache.value;
}

/** Poojas + categories + platform settings, shared across devotee screens with a short cache. */
export function useCatalog() {
  const state = useAsync(() => loadCatalog(false), []);
  return {
    ...state,
    reload: async () => {
      cache = null;
      await state.reload();
    },
  };
}
