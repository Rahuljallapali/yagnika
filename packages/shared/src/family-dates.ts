/**
 * Family dates kept by the lunar calendar: a birthday, Taddinam (the yearly shraddha), wedding
 * anniversary… is remembered as a lunar month + tithi, and falls on a different civil date every
 * year. Birthdays and anniversaries follow the tithi at sunrise; Taddinam follows the tithi at
 * aparahna (the 4th fifth of daytime), as shraddha is performed then. Adhika masam is skipped —
 * the date is kept in the nija month.
 *
 * Dates are worked out for Hyderabad, the Telugu calendar's default (as on /panchangam).
 */
import type { Locale } from './i18n';
import { julianDay, sunTimes } from './panchang';
import { calendarDayDetail, lunarDateAt, nextLunarDate, type LunarObservance } from './telugu-calendar';
import { daysBetweenISO } from './festival-poojas';
import { addDaysISO } from './time';

export const FAMILY_DATE_KINDS = ['BIRTHDAY', 'TADDINAM', 'ANNIVERSARY', 'OTHER'] as const;
export type FamilyDateKind = (typeof FAMILY_DATE_KINDS)[number];
export const isFamilyDateKind = (v: unknown): v is FamilyDateKind => typeof v === 'string' && (FAMILY_DATE_KINDS as readonly string[]).includes(v);

export const FAMILY_DATES_MAX = 50;
/** Reminder lead times offered (days before the date; 0 = on the day). */
export const FAMILY_REMIND_DAYS = [0, 1, 2, 3, 7] as const;

export interface FamilyDate {
  id: string;
  user_id: string;
  name: string;
  kind: FamilyDateKind;
  /** 0 = Chaitra .. 11 = Phalguna */
  lunar_month: number;
  /** 1..30 (15 = Purnima, 30 = Amavasya) */
  tithi: number;
  original_date: string | null;
  /** Time of birth / passing in IST ("HH:MM:SS"), if entered with the date. */
  original_time?: string | null;
  note: string | null;
  remind_days_before: number;
  reminders_on: boolean;
  created_at: string;
  updated_at: string;
}

export type FamilyDateInput = Pick<FamilyDate, 'name' | 'kind' | 'lunar_month' | 'tithi' | 'original_date' | 'original_time' | 'note' | 'remind_days_before' | 'reminders_on'>;

/** The stored time as "HH:MM", or '' when none was entered. */
export const familyTimeOf = (r: Pick<FamilyDate, 'original_time'>): string => (r.original_time ?? '').slice(0, 5);

/** The original date and time as an instant (IST), or null without both. */
export function familyOriginalAt(r: Pick<FamilyDate, 'original_date' | 'original_time'>): Date | null {
  const time = familyTimeOf(r);
  return r.original_date && /^\d{2}:\d{2}$/.test(time) ? new Date(`${r.original_date}T${time}:00+05:30`) : null;
}

/** A pooja that suits the occasion, for a "Book" link on its date. */
export const FAMILY_DATE_POOJA: Partial<Record<FamilyDateKind, string>> = {
  TADDINAM: 'samvatsarikam',
  ANNIVERSARY: 'satyanarayana-puja',
};

const HYD_LAT = 17.385;
const HYD_LNG = 78.4867;

export const familyObservance = (kind: FamilyDateKind): LunarObservance => (kind === 'TADDINAM' ? 'aparahna' : 'sunrise');

/**
 * Lunar month and tithi of a civil date — at `time` (HH:MM, IST) if given, else at sunrise.
 * An adhika month is reported as the nija month of the same name.
 */
export function lunarDateOf(iso: string, time?: string | null): { lunar_month: number; tithi: number; adhika: boolean } {
  const at = time && /^\d{2}:\d{2}$/.test(time) ? new Date(`${iso}T${time}:00+05:30`) : sunTimes(iso, HYD_LAT, HYD_LNG).sunrise;
  const d = lunarDateAt(julianDay(at));
  return { lunar_month: d.month, tithi: d.tithi, adhika: d.adhika };
}

/** The next civil date (on or after `fromIso`) a family date falls on. */
export function nextFamilyDate(row: Pick<FamilyDate, 'kind' | 'lunar_month' | 'tithi'>, fromIso: string): string | null {
  return nextLunarDate(row.lunar_month, row.tithi, familyObservance(row.kind), fromIso, HYD_LAT, HYD_LNG);
}

/** The next `count` civil dates a family date falls on, one per lunar year. */
export function familyDateOccurrences(row: Pick<FamilyDate, 'kind' | 'lunar_month' | 'tithi'>, fromIso: string, count: number): string[] {
  const out: string[] = [];
  let from = fromIso;
  for (let i = 0; i < count; i++) {
    const next = nextFamilyDate(row, from);
    if (!next) break;
    out.push(next);
    from = addDaysISO(next, 300); // the next one is ~354–384 days later
  }
  return out;
}

/** "Magha Masam · Shukla Paksha · Panchami" */
export const familyLunarLabel = (row: Pick<FamilyDate, 'lunar_month' | 'tithi'>, locale: Locale) =>
  calendarDayDetail({ month: row.lunar_month, tithi: row.tithi, adhika: false }, locale);

export interface UpcomingFamilyDate<T> {
  row: T;
  date: string;
  inDays: number;
}

/** Rows with their next date, soonest first. */
export function upcomingFamilyDates<T extends Pick<FamilyDate, 'kind' | 'lunar_month' | 'tithi'>>(rows: readonly T[], todayIso: string): UpcomingFamilyDate<T>[] {
  return rows
    .map((row) => {
      const date = nextFamilyDate(row, todayIso);
      return date ? { row, date, inDays: daysBetweenISO(todayIso, date) } : null;
    })
    .filter((x): x is UpcomingFamilyDate<T> => x !== null)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Escapes text for an iCalendar property value. */
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, (c) => `\\${c}`);

/**
 * An iCalendar file with the next `years` occurrences of each date as all-day events, each with an
 * alarm at 9 AM `remind_days_before` days ahead (when reminders are on).
 */
export function familyDatesIcs(
  rows: readonly (Pick<FamilyDate, 'id' | 'name' | 'kind' | 'lunar_month' | 'tithi' | 'note' | 'remind_days_before' | 'reminders_on'>)[],
  todayIso: string,
  title: (row: (typeof rows)[number]) => string,
  locale: Locale,
  years = 5,
  stamp = new Date(),
): string {
  const ymd = (iso: string) => iso.replace(/-/g, '');
  const dtstamp = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yagnika//Family dates//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const row of rows) {
    for (const date of familyDateOccurrences(row, todayIso, years)) {
      const desc = [familyLunarLabel(row, locale), row.note ?? ''].filter(Boolean).join('\n');
      lines.push(
        'BEGIN:VEVENT',
        `UID:${row.id}-${ymd(date)}@yagnika.co.in`,
        `DTSTAMP:${dtstamp}`,
        `DTSTART;VALUE=DATE:${ymd(date)}`,
        `DTEND;VALUE=DATE:${ymd(addDaysISO(date, 1))}`,
        `SUMMARY:${icsText(title(row))}`,
        `DESCRIPTION:${icsText(desc)}`,
        'TRANSP:TRANSPARENT',
      );
      if (row.reminders_on) {
        const hours = row.remind_days_before * 24 - 9; // 9 AM, n days before
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(title(row))}`, `TRIGGER:${hours > 0 ? `-PT${hours}H` : `PT${-hours}H`}`, 'END:VALARM');
      }
      lines.push('END:VEVENT');
    }
  }
  lines.push('END:VCALENDAR');
  // Lines longer than 75 octets are folded (RFC 5545 §3.1).
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

/** UTF-8 length of a character (the shared package has no TextEncoder type). */
const utf8Len = (ch: string) => {
  const c = ch.codePointAt(0) ?? 0;
  return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
};

function foldIcsLine(line: string): string {
  const parts: string[] = [];
  let cur = '';
  let curLen = 0;
  for (const ch of line) {
    const n = utf8Len(ch);
    if (curLen + n > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = '';
      curLen = 0;
    }
    cur += ch;
    curLen += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}
