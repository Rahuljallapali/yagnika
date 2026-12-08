import type { Locale } from '@yagnika/shared';

import { appEn, type AppDictionary } from './app/en';
import { appHi } from './app/hi';
import { appTe } from './app/te';
import { webEn, type WebDictionary } from './web/en';
import { webHi } from './web/hi';
import { webTe } from './web/te';

/** Website wording + mobile-only strings; sections with the same name are merged key by key. */
export type Dictionary = WebDictionary & AppDictionary;

function merge(web: WebDictionary, app: AppDictionary): Dictionary {
  const out: Record<string, unknown> = { ...web };
  for (const [section, strings] of Object.entries(app)) {
    const base = out[section];
    out[section] = base && typeof base === 'object' && !Array.isArray(base) ? { ...base, ...strings } : strings;
  }
  return out as Dictionary;
}

export const dictionaries: Record<Locale, Dictionary> = {
  en: merge(webEn, appEn),
  te: merge(webTe, appTe),
  hi: merge(webHi, appHi),
};

/** Display name of a language stored in English on a Pandit's profile ("Telugu" → "తెలుగు"). */
export const languageName = (t: Dictionary, language: string): string =>
  (t.priestForm.languageNames as Record<string, string>)[language] ?? language;

export { fmt, plural, type PluralForms } from './format';
