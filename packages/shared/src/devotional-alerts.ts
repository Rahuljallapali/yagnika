/**
 * Vratam and tithi reminders: what a devotee can choose to be told about the day before, and what a
 * given civil date holds (in Hyderabad, like the rest of the reminders).
 */
import type { Locale } from './i18n';
import { addDaysISO } from './time';
import { isMasaShivaratri, teluguCalendarDays, type DayMarker, type FestivalId } from './telugu-calendar';

export const DEVOTIONAL_ALERTS = ['EKADASHI', 'PURNIMA', 'AMAVASYA', 'PRADOSHAM', 'SANKASHTI', 'SHIVARATRI', 'MAHALAYA', 'SPECIAL'] as const;
export type DevotionalAlert = (typeof DEVOTIONAL_ALERTS)[number];
/** On for new accounts (matches the database default). */
export const DEVOTIONAL_ALERTS_DEFAULT: readonly DevotionalAlert[] = ['EKADASHI', 'PURNIMA', 'AMAVASYA', 'SHIVARATRI', 'MAHALAYA', 'SPECIAL'];

export type SpecialDay = 'KARTIKA_START' | 'KARTIKA_MONDAY' | 'SHRAVANA_FRIDAY' | 'MARGASHIRA_THURSDAY';

export const DEVOTIONAL_DAY_NAMES: Record<SpecialDay | 'SHIVARATRI', Record<Locale, string>> = {
  SHIVARATRI: { en: 'Masa Shivaratri', te: 'మాస శివరాత్రి', hi: 'मासिक शिवरात्रि' },
  KARTIKA_START: { en: 'Kartika Masam begins', te: 'కార్తీక మాసం ప్రారంభం', hi: 'कार्तिक मास आरंभ' },
  KARTIKA_MONDAY: { en: 'Kartika Somavaram', te: 'కార్తీక సోమవారం', hi: 'कार्तिक सोमवार' },
  SHRAVANA_FRIDAY: { en: 'Shravana Shukravaram', te: 'శ్రావణ శుక్రవారం', hi: 'श्रावण शुक्रवार' },
  MARGASHIRA_THURSDAY: { en: 'Margashira Lakshmivaram', te: 'మార్గశిర లక్ష్మీవారం', hi: 'मार्गशीर्ष गुरुवार' },
};

export interface DevotionalDay {
  iso: string;
  /** Lunar month at sunrise (0 = Chaitra) and whether it is adhika */
  month: number;
  adhika: boolean;
  /** Tithi at sunrise, 1..30 */
  tithi: number;
  markers: DayMarker[];
  shivaratri: boolean;
  special: SpecialDay[];
  festivals: FestivalId[];
}

/** Everything a devotee may be reminded of on `iso`. */
export function devotionalDay(iso: string): DevotionalDay {
  const days = teluguCalendarDays(addDaysISO(iso, -1), iso);
  const d = days[days.length - 1];
  const prev = days[days.length - 2];
  const special: SpecialDay[] = [];
  if (!d.adhika) {
    if (d.month === 7 && prev && (prev.month !== 7 || prev.adhika)) special.push('KARTIKA_START');
    if (d.month === 7 && d.weekday === 1) special.push('KARTIKA_MONDAY');
    if (d.month === 4 && d.weekday === 5) special.push('SHRAVANA_FRIDAY');
    if (d.month === 8 && d.weekday === 4) special.push('MARGASHIRA_THURSDAY');
  }
  return {
    iso,
    month: d.month,
    adhika: d.adhika,
    tithi: d.tithi,
    markers: d.markers,
    shivaratri: isMasaShivaratri(iso),
    special,
    festivals: d.festivals,
  };
}

/**
 * The Mahalaya Paksha tithi (Bhadrapada Krishna paksha) for a Taddinam on `tithi` (1..30): the same
 * tithi of the dark fortnight; Purnima and Amavasya both fall to Mahalaya Amavasya.
 */
export const mahalayaTithi = (tithi: number): number => (tithi === 15 || tithi === 30 ? 30 : tithi <= 14 ? tithi + 15 : tithi);
