import { getPanchang, type Panchang, type TimeWindow } from './panchang';
import { istDateTime, formatTimeIST } from './time';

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
  /** false when the slot is in the past / too soon, or overlaps Rahu Kaal at its start */
  selectable: boolean;
}

const overlaps = (a: TimeWindow, s: Date, e: Date) => a.start < e && s < a.end;
const contains = (a: TimeWindow, t: Date) => a.start <= t && t < a.end;

/** Minimum lead time before a ceremony can be booked. Mirrors `create_booking` in SQL. */
export const MIN_BOOKING_LEAD_MINUTES = 120;

/**
 * Builds muhurat slots for a date. A slot whose *start* falls in Rahu Kaal, Yamaganda or Gulika
 * is marked AVOID and disabled; slots touching Abhijit / Brahma Muhurat are AUSPICIOUS.
 */
export function muhuratSlots(
  isoDate: string,
  durationMinutes: number,
  lat?: number,
  lng?: number,
  now: Date = new Date(),
): { panchang: Panchang; slots: MuhuratSlot[] } {
  const panchang = getPanchang(isoDate, lat, lng);
  const earliest = new Date(now.getTime() + MIN_BOOKING_LEAD_MINUTES * 60000);

  const slots = MUHURAT_START_TIMES.map((time): MuhuratSlot => {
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
      selectable: quality !== 'AVOID' && start >= earliest,
    };
  });

  return { panchang, slots };
}
