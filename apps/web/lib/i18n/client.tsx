'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { friendlyErrorI18n, type Locale } from '@yagnika/shared';
import { fmt, plural, type PluralForms } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  fmt: typeof fmt;
  plural: (n: number, forms: PluralForms, vars?: Record<string, string | number>) => string;
  /** Localised message for an RPC / edge-function / Postgres error. */
  err: (e: unknown) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/** Provides the active locale and its dictionary (sent once from the root layout). */
export function I18nProvider({ locale, dict, children }: { locale: Locale; dict: Dictionary; children: ReactNode }) {
  // Helpers are memoised per locale so they are stable hook dependencies.
  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: dict,
      fmt,
      plural: (n: number, forms: PluralForms, vars?: Record<string, string | number>) => plural(locale, n, forms, vars),
      err: (e: unknown) => friendlyErrorI18n(e, locale),
    }),
    [locale, dict],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
