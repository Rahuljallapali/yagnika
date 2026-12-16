/**
 * Muhurat finder: good days and time windows for an occasion (marriage, griha pravesham, naming…).
 *
 * Each day is scanned in short steps. A moment is good when the tithi, nakshatra, weekday and
 * lunar month suit the occasion, the yoga is auspicious, the karana is not Vishti (Bhadra), and it is
 * outside Rahu kalam, Yamaganda and Gulika. Adhika masam is avoided for every occasion. With the
 * person's janma nakshatra, taras 3, 5 and 7 (Vipat, Pratyak, Naidhana) are avoided too.
 *
 * The rules are the commonly followed ones (Muhurta Chintamani, simplified). Lagna shuddhi, Guru /
 * Shukra moudhyami and eclipses are not checked — a pandit confirms the final muhurat.
 */
import type { Locale } from './i18n';
import { getPanchang, julianDay, lahiriAyanamsa, moonLongitude, sunLongitude, type TimeWindow } from './panchang';
import { teluguCalendarDays } from './telugu-calendar';
import { addDaysISO } from './time';

export const MUHURAT_OCCASIONS = [
  'VIVAHA',
  'NISCHITARTHAM',
  'GRIHA_PRAVESHAM',
  'SHANKUSTHAPANA',
  'NAMAKARANA',
  'ANNAPRASHANA',
  'AKSHARABHYASAM',
  'UPANAYANAM',
  'VEHICLE',
  'BUSINESS',
] as const;
export type MuhuratOccasion = (typeof MUHURAT_OCCASIONS)[number];
export const isMuhuratOccasion = (v: unknown): v is MuhuratOccasion => typeof v === 'string' && (MUHURAT_OCCASIONS as readonly string[]).includes(v);

export const MUHURAT_OCCASION_NAMES: Record<MuhuratOccasion, Record<Locale, string>> = {
  VIVAHA: { en: 'Marriage', te: 'వివాహం', hi: 'विवाह' },
  NISCHITARTHAM: { en: 'Engagement', te: 'నిశ్చితార్థం', hi: 'सगाई' },
  GRIHA_PRAVESHAM: { en: 'Griha pravesham (house warming)', te: 'గృహ ప్రవేశం', hi: 'गृह प्रवेश' },
  SHANKUSTHAPANA: { en: 'Bhoomi pooja / foundation stone', te: 'శంకుస్థాపన / భూమి పూజ', hi: 'भूमि पूजन / शिलान्यास' },
  NAMAKARANA: { en: 'Naming ceremony', te: 'నామకరణం', hi: 'नामकरण' },
  ANNAPRASHANA: { en: 'Annaprashana (first rice)', te: 'అన్నప్రాశన', hi: 'अन्नप्राशन' },
  AKSHARABHYASAM: { en: 'Aksharabhyasam (start of learning)', te: 'అక్షరాభ్యాసం', hi: 'विद्यारंभ (अक्षरारंभ)' },
  UPANAYANAM: { en: 'Upanayanam (sacred thread)', te: 'ఉపనయనం', hi: 'उपनयन (जनेऊ)' },
  VEHICLE: { en: 'New vehicle', te: 'కొత్త వాహనం', hi: 'नया वाहन' },
  BUSINESS: { en: 'Business opening', te: 'వ్యాపార ప్రారంభం', hi: 'व्यापार आरंभ' },
};

interface OccasionRule {
  /** Good nakshatras, 0 = Ashwini */
  nakshatras: readonly number[];
  /** Good weekdays, 0 = Sunday */
  weekdays: readonly number[];
  /** Good lunar months (0 = Chaitra); null = any month except Adhika */
  months: readonly number[] | null;
  /** Good tithis, 1..30 (16..30 = Krishna paksha) */
  tithis: readonly number[];
  /** Also search the night (weddings are often held after sunset) */
  night: boolean;
  /** Pooja to book for this occasion */
  pooja: string | null;
}

/** Shukla Dwitiya, Tritiya, Panchami, Saptami, Dashami, Ekadashi, Dwadashi, Trayodashi. */
const SHUKLA = [2, 3, 5, 7, 10, 11, 12, 13] as const;
/** …plus Krishna Dwitiya, Tritiya and Panchami. */
const STANDARD = [...SHUKLA, 17, 18, 20] as const;
/** …plus Purnima. */
const STANDARD_PURNIMA = [...STANDARD, 15] as const;

const SANSKARA_NAKSHATRAS = [0, 3, 4, 6, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26] as const;
const NOT_ASHADHA_BHADRA_PUSHYA = [0, 1, 2, 4, 6, 7, 8, 10, 11] as const;

export const MUHURAT_RULES: Record<MuhuratOccasion, OccasionRule> = {
  VIVAHA: { nakshatras: [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26], weekdays: [1, 3, 4, 5], months: [1, 2, 4, 7, 8, 10, 11], tithis: STANDARD, night: true, pooja: 'vivaham' },
  NISCHITARTHAM: { nakshatras: [3, 4, 9, 11, 12, 14, 16, 18, 20, 25, 26], weekdays: [1, 3, 4, 5], months: NOT_ASHADHA_BHADRA_PUSHYA, tithis: STANDARD, night: false, pooja: 'nischitartham' },
  GRIHA_PRAVESHAM: { nakshatras: [3, 4, 11, 13, 16, 20, 25, 26], weekdays: [1, 3, 4, 5], months: [1, 2, 4, 7, 8, 10, 11], tithis: STANDARD, night: false, pooja: 'griha-pravesh' },
  SHANKUSTHAPANA: { nakshatras: [3, 4, 7, 11, 12, 13, 14, 16, 20, 21, 22, 23, 25, 26], weekdays: [1, 3, 4, 5], months: NOT_ASHADHA_BHADRA_PUSHYA, tithis: STANDARD, night: false, pooja: 'shankusthapana' },
  NAMAKARANA: { nakshatras: SANSKARA_NAKSHATRAS, weekdays: [1, 3, 4, 5], months: null, tithis: STANDARD_PURNIMA, night: false, pooja: 'namakaranam' },
  ANNAPRASHANA: { nakshatras: SANSKARA_NAKSHATRAS, weekdays: [1, 3, 4, 5], months: null, tithis: STANDARD_PURNIMA, night: false, pooja: 'annaprasana' },
  AKSHARABHYASAM: { nakshatras: [0, 4, 5, 6, 7, 10, 12, 13, 14, 18, 19, 21, 22, 23, 24, 26], weekdays: [0, 1, 3, 4, 5], months: null, tithis: STANDARD_PURNIMA, night: false, pooja: 'aksharabhyasam' },
  UPANAYANAM: { nakshatras: [0, 3, 4, 6, 7, 11, 12, 13, 14, 20, 21, 22, 23, 25, 26], weekdays: [0, 1, 3, 4, 5], months: [0, 1, 2, 10, 11], tithis: SHUKLA, night: false, pooja: 'upanayanam' },
  VEHICLE: { nakshatras: [0, 4, 6, 7, 12, 13, 14, 16, 21, 22, 23, 26], weekdays: [0, 1, 3, 4, 5], months: null, tithis: STANDARD_PURNIMA, night: false, pooja: 'ganapathi-pooja' },
  BUSINESS: { nakshatras: [0, 3, 4, 7, 11, 12, 13, 16, 20, 21, 22, 25, 26], weekdays: [1, 3, 4, 5], months: null, tithis: STANDARD_PURNIMA, night: false, pooja: 'business-inauguration-pooja' },
};

/** Vishkambha, Atiganda, Shula, Ganda, Vyaghata, Vajra, Vyatipata, Parigha, Vaidhriti (0-based). */
const BAD_YOGAS = new Set([0, 5, 8, 9, 12, 14, 16, 18, 26]);
/** Taras to avoid, counted from the janma nakshatra (1..9). */
const BAD_TARAS = new Set([3, 5, 7]);

const STEP_MIN = 6;
/** Shortest window worth showing: one muhurta (48 min). */
const MIN_WINDOW_MIN = 48;

const norm360 = (x: number) => ((x % 360) + 360) % 360;
const NAK = 360 / 27;

interface Moment {
  /** 1..30 */
  tithi: number;
  /** 0..26 */
  nakshatra: number;
  yoga: number;
  vishti: boolean;
}

function momentAt(date: Date): Moment {
  const jd = julianDay(date);
  const ay = lahiriAyanamsa(jd);
  const sun = sunLongitude(jd);
  const moon = moonLongitude(jd);
  const el = norm360(moon - sun);
  const k = Math.floor(el / 6); // karana 0..59; movable karanas 1..56 cycle Bava … Vishti
  return {
    tithi: Math.floor(el / 12) + 1,
    nakshatra: Math.floor(norm360(moon - ay) / NAK),
    yoga: Math.floor(norm360(sun + moon - 2 * ay) / NAK),
    vishti: k >= 1 && k <= 56 && (k - 1) % 7 === 6,
  };
}

export interface MuhuratWindow {
  start: Date;
  end: Date;
  /** Tithi (1..30) and nakshatra (0..26) when the window opens */
  tithi: number;
  nakshatra: number;
  /** Overlaps Abhijit muhurat (not counted on Wednesdays) */
  abhijit: boolean;
  /** Falls after sunset */
  night: boolean;
}

export interface MuhuratDay {
  iso: string;
  weekday: number;
  /** Lunar month, 0 = Chaitra */
  month: number;
  windows: MuhuratWindow[];
}

const inside = (w: TimeWindow, t: Date) => w.start <= t && t < w.end;

/**
 * Good days for `occasion` from `startIso` for `days` days at a place. `janmaNakshatra` (0..26),
 * when known, also avoids the person's unfavourable taras.
 */
export function findMuhurats(occasion: MuhuratOccasion, startIso: string, days: number, lat: number, lng: number, janmaNakshatra: number | null = null): MuhuratDay[] {
  const rule = MUHURAT_RULES[occasion];
  const nakshatras = new Set(rule.nakshatras);
  const tithis = new Set(rule.tithis);
  const out: MuhuratDay[] = [];
  const calendar = teluguCalendarDays(startIso, addDaysISO(startIso, days), lat, lng);

  for (let i = 0; i < calendar.length - 1; i++) {
    const day = calendar[i];
    if (day.adhika || !rule.weekdays.includes(day.weekday)) continue;
    if (rule.months && !rule.months.includes(day.month)) continue;

    const p = getPanchang(day.iso, lat, lng);
    const blocked = [p.rahuKaal, p.yamaganda, p.gulikaKaal];
    const until = rule.night ? calendar[i + 1].sunrise : day.sunset;
    const good = (t: Date, m: Moment) =>
      tithis.has(m.tithi) &&
      nakshatras.has(m.nakshatra) &&
      !BAD_YOGAS.has(m.yoga) &&
      !m.vishti &&
      !blocked.some((w) => inside(w, t)) &&
      (janmaNakshatra === null || !BAD_TARAS.has((((m.nakshatra - janmaNakshatra + 27) % 27) + 1) % 9 || 9));

    const windows: MuhuratWindow[] = [];
    let open: { start: Date; last: Date; m: Moment } | null = null;
    const close = () => {
      if (open && open.last.getTime() - open.start.getTime() >= MIN_WINDOW_MIN * 60000) {
        windows.push({
          start: open.start,
          end: open.last,
          tithi: open.m.tithi,
          nakshatra: open.m.nakshatra,
          abhijit: day.weekday !== 3 && open.start < p.abhijitMuhurat.end && p.abhijitMuhurat.start < open.last,
          night: open.start >= day.sunset,
        });
      }
      open = null;
    };
    for (let t = day.sunrise.getTime(); t <= until.getTime(); t += STEP_MIN * 60000) {
      // day and night windows are shown separately
      if (open !== null && t >= day.sunset.getTime() && (open as { start: Date }).start < day.sunset) close();
      const at = new Date(t);
      const m = momentAt(at);
      if (good(at, m)) {
        if (open) open.last = at;
        else open = { start: at, last: at, m };
      } else close();
    }
    close();
    if (windows.length) out.push({ iso: day.iso, weekday: day.weekday, month: day.month, windows });
  }
  return out;
}

