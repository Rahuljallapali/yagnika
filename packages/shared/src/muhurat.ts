import { getPanchang, type Panchang, type TimeWindow } from './panchang';
import { addDaysISO, istDateTime, formatTimeIST, todayIST } from './time';

/** Standard start times offered for home ceremonies (IST). */
export const MUHURAT_START_TIMES = ['05:30', '07:00', '08:30', '10:00', '11:30', '13:00', '14:30', '16:00', '17:30', '19:00'] as const;

export type MuhuratQuality = 'AUSPICIOUS' | 'GOOD' | 'AVOID';
export type MuhuratReason = 'SHUBHA' | 'RAHU' | 'YAMAGANDA' | 'GULIKA' | 'ABHIJIT' | 'BRAHMA' | 'BEFORE_RAHU';

export interface MuhuratSlot {
  /** "HH:MM" IST */
  time: string;
  start: Date;
  end: Date;
  label: string;
  quality: MuhuratQuality;
  /** English reason (kept for compatibility); translate via `reasonCode` + MUHURAT_REASON_LABELS */
  reason: string;
  reasonCode: MuhuratReason;
  /** false when the slot is outside the booking window, or (suggested slots only) starts in Rahu Kaal etc. */
  selectable: boolean;
}

const overlaps = (a: TimeWindow, s: Date, e: Date) => a.start < e && s < a.end;
const contains = (a: TimeWindow, t: Date) => a.start <= t && t < a.end;

/** Minimum lead time before a ceremony can be booked. Mirrors `create_booking` in SQL. */
export const MIN_BOOKING_LEAD_MINUTES = 120;
/** Last bookable day, counted from today (calendar range). `create_booking` allows 365 days. */
export const MAX_BOOKING_DAYS_AHEAD = 364;

/** A date handed to the booking form (e.g. ?date= from a festival link): YYYY-MM-DD within the booking window, else null. */
export function validBookingDate(value: unknown, today: string = todayIST()): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  if (Number.isNaN(Date.parse(`${value}T00:00:00Z`))) return null;
  return value >= today && value <= addDaysISO(today, MAX_BOOKING_DAYS_AHEAD) ? value : null;
}

/** Whether a start instant is inside the bookable window: at least 2 h from now, at most ~12 months ahead. */
export function inBookingWindow(start: Date, now: Date = new Date()): boolean {
  const t = start.getTime();
  return t >= now.getTime() + MIN_BOOKING_LEAD_MINUTES * 60000 && t <= now.getTime() + (MAX_BOOKING_DAYS_AHEAD + 1) * 86400000 - 3600000;
}

/**
 * Builds the suggested muhurat slots for a date. A slot whose *start* falls in Rahu Kaal, Yamaganda
 * or Gulika is marked AVOID and disabled; slots touching Abhijit / Brahma Muhurat are AUSPICIOUS.
 */
export function muhuratSlots(
  isoDate: string,
  durationMinutes: number,
  lat?: number,
  lng?: number,
  now: Date = new Date(),
): { panchang: Panchang; slots: MuhuratSlot[] } {
  const panchang = getPanchang(isoDate, lat, lng);
  const slots = MUHURAT_START_TIMES.map((time) => judgeTime(panchang, isoDate, time, durationMinutes, now));
  return { panchang, slots };
}

/**
 * Judges an exact start time the devotee typed (e.g. one fixed by their family purohit). Unlike the
 * suggested slots, a time in Rahu Kaal / Yamaganda / Gulika stays selectable and is shown as a
 * warning, because the family may follow its own muhurat. Only the booking window is enforced.
 */
export function customMuhurat(
  isoDate: string,
  time: string,
  durationMinutes: number,
  lat?: number,
  lng?: number,
  now: Date = new Date(),
): { panchang: Panchang; slot: MuhuratSlot } {
  const panchang = getPanchang(isoDate, lat, lng);
  const slot = judgeTime(panchang, isoDate, time, durationMinutes, now);
  return { panchang, slot: { ...slot, selectable: inBookingWindow(slot.start, now) } };
}

function judgeTime(panchang: Panchang, isoDate: string, time: string, durationMinutes: number, now: Date): MuhuratSlot {
  const start = istDateTime(isoDate, time);
  const end = new Date(start.getTime() + durationMinutes * 60000);
  let quality: MuhuratQuality = 'GOOD';
  let reason = 'Shubha samay';
  let reasonCode: MuhuratReason = 'SHUBHA';

  if (contains(panchang.rahuKaal, start)) {
    quality = 'AVOID';
    reasonCode = 'RAHU';
    reason = `Rahu Kaal (${formatTimeIST(panchang.rahuKaal.start)} – ${formatTimeIST(panchang.rahuKaal.end)})`;
  } else if (contains(panchang.yamaganda, start)) {
    quality = 'AVOID';
    reasonCode = 'YAMAGANDA';
    reason = 'Yamaganda kaal';
  } else if (contains(panchang.gulikaKaal, start)) {
    quality = 'AVOID';
    reasonCode = 'GULIKA';
    reason = 'Gulika kaal';
  } else if (overlaps(panchang.abhijitMuhurat, start, end)) {
    quality = 'AUSPICIOUS';
    reasonCode = 'ABHIJIT';
    reason = 'Includes Abhijit Muhurat';
  } else if (start < panchang.sunrise && overlaps(panchang.brahmaMuhurat, start, new Date(start.getTime() + 60 * 60000))) {
    quality = 'AUSPICIOUS';
    reasonCode = 'BRAHMA';
    reason = 'Near Brahma Muhurat';
  } else if (overlaps(panchang.rahuKaal, start, end)) {
    reasonCode = 'BEFORE_RAHU';
    reason = 'Begins before Rahu Kaal';
  }

  return {
    time,
    start,
    end,
    label: `${formatTimeIST(start)} – ${formatTimeIST(end)}`,
    quality,
    reason,
    reasonCode,
    selectable: quality !== 'AVOID' && inBookingWindow(start, now),
  };
}
