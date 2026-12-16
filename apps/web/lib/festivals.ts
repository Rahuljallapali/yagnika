import 'server-only';
import type { Metadata } from 'next';
import { LOCALE_TAGS, LOCALES, festivalDaysOfYear, festivalSlug, type CalendarDay, type FestivalId, type Locale } from '@yagnika/shared';

/**
 * Festival pages are worked out for Hyderabad (the Telugu calendar's reference city) so every
 * visitor and search engine sees the same dates. Years are memoised for the life of the server.
 */
const byYear = new Map<number, CalendarDay[]>();

export function festivalDays(year: number): CalendarDay[] {
  let days = byYear.get(year);
  if (!days) {
    days = festivalDaysOfYear(year);
    byYear.set(year, days);
  }
  return days;
}

/** The days a festival falls on in a year: usually one, sometimes two or none. */
export function festivalDates(id: FestivalId, year: number): CalendarDay[] {
  return festivalDays(year).filter((d) => d.festivals.includes(id));
}

export const festivalsPath = (year?: number, id?: FestivalId) => (year ? (id ? `/festivals/${year}/${festivalSlug(id)}` : `/festivals/${year}`) : '/festivals');

/** `path` in a language: English is the plain URL, Telugu and Hindi add `?lang=`. */
export const localizedPath = (path: string, locale: Locale) => (locale === 'en' ? path : `${path}?lang=${locale}`);

/** canonical + hreflang links, so each language version of a page is indexed on its own URL. */
export function languageAlternates(path: string, locale: Locale): Metadata['alternates'] {
  return {
    canonical: localizedPath(path, locale),
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], localizedPath(path, l)])),
      'x-default': path,
    },
  };
}
