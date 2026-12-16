import { addDaysISO } from './time';
import { teluguCalendarDays, type CalendarDay, type DayMarker, type FestivalId } from './telugu-calendar';

/**
 * Poojas traditionally performed on each festival / special day, by catalog slug
 * (see supabase/seed_catalog_v2.sql). Clients hide slugs that aren't active in the catalog.
 */
export const FESTIVAL_POOJAS: Record<FestivalId, string[]> = {
  UGADI: ['ganapathi-pooja', 'satyanarayana-puja'],
  SRI_RAMA_NAVAMI: ['satyanarayana-puja'],
  AKSHAYA_TRITIYA: ['lakshmi-devi-pooja'],
  HANUMAN_JAYANTI: ['anjaneya-swamy-abhishekam'],
  THOLI_EKADASHI: ['satyanarayana-puja'],
  GURU_PURNIMA: ['guru-pooja'],
  NAGULA_PANCHAMI: ['abhishekam'],
  VARALAKSHMI_VRATAM: ['varalakshmi-vratham'],
  RAKHI_PURNIMA: ['satyanarayana-puja'],
  KRISHNASHTAMI: ['satyanarayana-puja'],
  VINAYAKA_CHAVITHI: ['ganapathi-pooja', 'ganesh-navaratri', 'ganapati-homam'],
  MAHALAYA_AMAVASYA: ['pitru-tarpanam', 'pinda-pradanam'],
  DURGASHTAMI: ['durga-pooja', 'chandi-homam'],
  MAHANAVAMI: ['durga-navaratri', 'chandi-homam'],
  VIJAYADASHAMI: ['durga-pooja'],
  NARAKA_CHATURDASHI: ['lakshmi-devi-pooja'],
  DEEPAVALI: ['lakshmi-devi-pooja', 'kedareswara-vratham'],
  NAGULA_CHAVITHI: ['abhishekam'],
  KSHEERABDI_DWADASHI: ['satyanarayana-puja'],
  KARTHIKA_PURNIMA: ['rudrabhishekam', 'satyanarayana-puja', 'sahasra-lingarchana'],
  SUBRAHMANYA_SHASHTHI: ['abhishekam'],
  VAIKUNTHA_EKADASHI: ['satyanarayana-puja', 'sudarshana-homam'],
  BHOGI: ['ganapathi-pooja'],
  MAKARA_SANKRANTI: ['pitru-tarpanam', 'satyanarayana-puja'],
  KANUMA: ['ganapathi-pooja'],
  VASANTA_PANCHAMI: ['aksharabhyasam'],
  RATHA_SAPTAMI: ['navagraha-shanti'],
  MAHA_SHIVARATRI: ['rudrabhishekam', 'maha-nyasa-rudrabhishekam', 'linga-aaradhana', 'rudra-homam'],
  HOLI: ['lakshmi-devi-pooja'],
};

export const MARKER_POOJAS: Record<DayMarker, string[]> = {
  EKADASHI: ['satyanarayana-puja'],
  PURNIMA: ['satyanarayana-puja'],
  AMAVASYA: ['pitru-tarpanam'],
  PRADOSHAM: ['rudrabhishekam'],
  SANKASHTI: ['ganapathi-pooja'],
};

/** Poojas suited to a day: its festivals' first, then its special days', without repeats. */
export function poojasForDay(d: Pick<CalendarDay, 'festivals' | 'markers'>, max = 3): string[] {
  const out: string[] = [];
  for (const f of d.festivals) for (const s of FESTIVAL_POOJAS[f]) if (!out.includes(s)) out.push(s);
  for (const m of d.markers) for (const s of MARKER_POOJAS[m]) if (!out.includes(s)) out.push(s);
  return out.slice(0, max);
}

/** Festival days from `fromIso` (inclusive) for the next `days` days. */
export function upcomingFestivalDays(fromIso: string, days: number, lat?: number, lng?: number): CalendarDay[] {
  return teluguCalendarDays(fromIso, addDaysISO(fromIso, days), lat, lng).filter((d) => d.festivals.length > 0);
}

/** Whole days from one YYYY-MM-DD to another. */
export function daysBetweenISO(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`)) / 86_400_000);
}
