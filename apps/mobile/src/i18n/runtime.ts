import { DEFAULT_LOCALE, type Locale } from '@yagnika/shared';

/**
 * The active UI language for code that runs outside React (error mapping in lib/errors, receipts).
 * Kept in sync by <I18nProvider>.
 */
let current: Locale = DEFAULT_LOCALE;

export const getRuntimeLocale = (): Locale => current;

export function setRuntimeLocale(locale: Locale) {
  current = locale;
}
