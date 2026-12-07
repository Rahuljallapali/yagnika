import 'server-only';
import { cache } from 'react';
import { cookies, headers } from 'next/headers';
import { isLocale, negotiateLocale, type Locale } from '@yagnika/shared';
import { getSession } from '@/lib/auth';
import { LOCALE_COOKIE, fmt, plural, type PluralForms } from '@/lib/i18n/config';
import { dictionaries, type Dictionary } from '@/lib/i18n/dictionaries';

/**
 * Active UI language for this request:
 *   1. the `yagnika_locale` cookie (set by the language switcher)
 *   2. the signed-in user's `profiles.preferred_language` (when they have chosen a non-default)
 *   3. the browser's Accept-Language
 *   4. English
 */
export const getLocale = cache(async (): Promise<Locale> => {
  const fromCookie = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (isLocale(fromCookie)) return fromCookie;
  try {
    const { profile } = await getSession();
    // 'en' is also the column default, so only a non-English choice is treated as explicit.
    if (profile && isLocale(profile.preferred_language) && profile.preferred_language !== 'en') return profile.preferred_language;
  } catch {
    // Supabase unreachable — fall through to the browser preference
  }
  return negotiateLocale((await headers()).get('accept-language'));
});

export interface ServerI18n {
  locale: Locale;
  t: Dictionary;
  fmt: typeof fmt;
  plural: (n: number, forms: PluralForms, vars?: Record<string, string | number>) => string;
}

export const getI18n = cache(async (): Promise<ServerI18n> => {
  const locale = await getLocale();
  return { locale, t: dictionaries[locale], fmt, plural: (n, forms, vars) => plural(locale, n, forms, vars) };
});
