import AsyncStorage from '@react-native-async-storage/async-storage';
import { friendlyErrorI18n, isLocale, negotiateLocale, type Locale } from '@yagnika/shared';
import { getLocales } from 'expo-localization';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { dictionaries, fmt, plural, type Dictionary, type PluralForms } from '@/i18n';
import { setRuntimeLocale } from '@/i18n/runtime';

const STORAGE_KEY = 'yagnika:locale';

interface I18nValue {
  locale: Locale;
  t: Dictionary;
  fmt: typeof fmt;
  plural: (n: number, forms: PluralForms, vars?: Record<string, string | number>) => string;
  /** Localised message for an RPC / edge-function / Auth error. */
  err: (e: unknown) => string;
  /** the stored choice has been read */
  ready: boolean;
  /** the person picked a language on this device (first-run screen is skipped) */
  chosen: boolean;
  /** Pins the language on this device (AsyncStorage); <LanguageSync> also saves it to the profile. */
  setLocale: (locale: Locale) => Promise<void>;
  /** Adopts a language without marking it as chosen on this device (e.g. from the profile). */
  adoptLocale: (locale: Locale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

function deviceLocale(): Locale {
  try {
    return negotiateLocale(getLocales().map((l) => l.languageTag).join(','));
  } catch {
    return 'en';
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(deviceLocale);
  const [ready, setReady] = useState(false);
  const [chosen, setChosen] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((stored) => {
        if (!active) return;
        if (isLocale(stored)) {
          setLocaleState(stored);
          setChosen(true);
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, []);

  // Non-React code (error mapping, receipts) reads the language from here.
  setRuntimeLocale(locale);

  const setLocale = useCallback(async (next: Locale) => {
    setLocaleState(next);
    setChosen(true);
    try {
      await AsyncStorage.setItem(STORAGE_KEY, next);
    } catch {
      // storage unavailable — the choice still applies for this session
    }
  }, []);

  const adoptLocale = useCallback((next: Locale) => setLocaleState(next), []);

  const value = useMemo<I18nValue>(
    () => ({
      locale,
      t: dictionaries[locale],
      fmt,
      plural: (n, forms, vars) => plural(locale, n, forms, vars),
      err: (e) => friendlyErrorI18n(e, locale),
      ready,
      chosen,
      setLocale,
      adoptLocale,
    }),
    [locale, ready, chosen, setLocale, adoptLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
