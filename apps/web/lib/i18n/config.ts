import { LOCALE_TAGS, type Locale } from '@yagnika/shared';

/** Cookie that pins the UI language (set by the language switcher). */
export const LOCALE_COOKIE = 'yagnika_locale';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Replaces `{name}` placeholders. Unknown placeholders are left as-is. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export interface PluralForms {
  one: string;
  other: string;
}

const rulesCache = new Map<Locale, Intl.PluralRules>();

/** Picks the plural form for `n` and interpolates `{n}` plus any extra vars. */
export function plural(locale: Locale, n: number, forms: PluralForms, vars: Record<string, string | number> = {}): string {
  let rules = rulesCache.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(LOCALE_TAGS[locale]);
    rulesCache.set(locale, rules);
  }
  const form = rules.select(n) === 'one' ? forms.one : forms.other;
  return fmt(form, { n, ...vars });
}

/** Pins the UI language in a cookie (client only). */
export function writeLocaleCookie(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}
