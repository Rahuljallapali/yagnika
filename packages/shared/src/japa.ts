import type { Locale } from './i18n';
import { addDaysISO } from './time';

/**
 * Japa (mantra repetition) counter — the pure logic shared by the website and the app.
 * One tap = one repetition = one bead; a full round of the mala rings the bell.
 */

export type JapaMantraId =
  | 'OM_NAMAH_SHIVAYA'
  | 'OM_NAMO_NARAYANAYA'
  | 'OM_NAMO_VENKATESAYA'
  | 'SRI_RAMA'
  | 'HARE_KRISHNA'
  | 'OM_GAM_GANAPATAYE'
  | 'OM_HANUMATE'
  | 'OM_VASUDEVAYA'
  | 'GAYATRI'
  | 'ANY';

export interface JapaMantra {
  id: JapaMantraId;
  /** Deity / short name for the picker */
  name: Record<Locale, string>;
  /** The mantra in Devanagari, Telugu and Roman letters (empty for "any mantra") */
  sa: string;
  te: string;
  en: string;
}

export const JAPA_MANTRAS: readonly JapaMantra[] = [
  { id: 'OM_NAMAH_SHIVAYA', name: { en: 'Shiva', te: 'శివుడు', hi: 'शिव' }, sa: 'ॐ नमः शिवाय', te: 'ఓం నమః శివాయ', en: 'Om Namah Shivaya' },
  { id: 'OM_NAMO_NARAYANAYA', name: { en: 'Narayana', te: 'నారాయణుడు', hi: 'नारायण' }, sa: 'ॐ नमो नारायणाय', te: 'ఓం నమో నారాయణాయ', en: 'Om Namo Narayanaya' },
  { id: 'OM_NAMO_VENKATESAYA', name: { en: 'Venkateswara', te: 'వేంకటేశ్వరుడు', hi: 'वेंकटेश्वर' }, sa: 'ॐ नमो वेङ्कटेशाय', te: 'ఓం నమో వేంకటేశాయ', en: 'Om Namo Venkatesaya' },
  { id: 'SRI_RAMA', name: { en: 'Rama', te: 'శ్రీరాముడు', hi: 'श्रीराम' }, sa: 'श्री राम जय राम जय जय राम', te: 'శ్రీ రామ జయ రామ జయ జయ రామ', en: 'Sri Rama Jaya Rama Jaya Jaya Rama' },
  {
    id: 'HARE_KRISHNA',
    name: { en: 'Hare Krishna', te: 'హరే కృష్ణ', hi: 'हरे कृष्ण' },
    sa: 'हरे कृष्ण हरे कृष्ण कृष्ण कृष्ण हरे हरे । हरे राम हरे राम राम राम हरे हरे',
    te: 'హరే కృష్ణ హరే కృష్ణ కృష్ణ కృష్ణ హరే హరే । హరే రామ హరే రామ రామ రామ హరే హరే',
    en: 'Hare Krishna Hare Krishna Krishna Krishna Hare Hare, Hare Rama Hare Rama Rama Rama Hare Hare',
  },
  { id: 'OM_GAM_GANAPATAYE', name: { en: 'Ganapati', te: 'గణపతి', hi: 'गणपति' }, sa: 'ॐ गं गणपतये नमः', te: 'ఓం గం గణపతయే నమః', en: 'Om Gam Ganapataye Namah' },
  { id: 'OM_HANUMATE', name: { en: 'Hanuman', te: 'హనుమంతుడు', hi: 'हनुमान' }, sa: 'ॐ श्री हनुमते नमः', te: 'ఓం శ్రీ హనుమతే నమః', en: 'Om Sri Hanumate Namah' },
  { id: 'OM_VASUDEVAYA', name: { en: 'Vasudeva', te: 'వాసుదేవుడు', hi: 'वासुदेव' }, sa: 'ॐ नमो भगवते वासुदेवाय', te: 'ఓం నమో భగవతే వాసుదేవాయ', en: 'Om Namo Bhagavate Vasudevaya' },
  {
    id: 'GAYATRI',
    name: { en: 'Gayatri', te: 'గాయత్రి', hi: 'गायत्री' },
    sa: 'ॐ भूर्भुवः स्वः । तत्सवितुर्वरेण्यं भर्गो देवस्य धीमहि । धियो यो नः प्रचोदयात् ॥',
    te: 'ఓం భూర్భువః స్వః । తత్సవితుర్వరేణ్యం భర్గో దేవస్య ధీమహి । ధియో యో నః ప్రచోదయాత్ ॥',
    en: 'Om Bhur Bhuvah Svah, Tat Savitur Varenyam, Bhargo Devasya Dhimahi, Dhiyo Yo Nah Prachodayat',
  },
  { id: 'ANY', name: { en: 'Any mantra', te: 'ఏ మంత్రమైనా', hi: 'कोई भी मंत्र' }, sa: '', te: '', en: '' },
];

export const japaMantra = (id: JapaMantraId): JapaMantra => JAPA_MANTRAS.find((m) => m.id === id) ?? JAPA_MANTRAS[0];

/** The mantra in the reader's script: Telugu for te, Devanagari for hi and en. */
export const japaMantraText = (m: JapaMantra, locale: Locale) => (locale === 'te' ? m.te : m.sa);

/** Beads per round. 108 is the full mala; 54 and 27 are the half and quarter malas. */
export const JAPA_BEADS = [27, 54, 108] as const;
export type JapaBeads = (typeof JAPA_BEADS)[number];

export interface JapaState {
  mantra: JapaMantraId;
  beads: JapaBeads;
  /** Beads counted in the current round (0 .. beads-1) */
  count: number;
  /** Rounds completed in this sitting */
  malas: number;
  /** Repetitions per day, YYYY-MM-DD (IST) → count */
  log: Record<string, number>;
  sound: boolean;
  vibrate: boolean;
}

export const JAPA_INITIAL: JapaState = { mantra: 'OM_NAMAH_SHIVAYA', beads: 108, count: 0, malas: 0, log: {}, sound: true, vibrate: true };

const LOG_DAYS = 400;

function addToLog(log: Record<string, number>, day: string, delta: number): Record<string, number> {
  const next = { ...log, [day]: Math.max(0, (log[day] ?? 0) + delta) };
  if (next[day] === 0) delete next[day];
  const oldest = addDaysISO(day, -LOG_DAYS);
  for (const k of Object.keys(next)) if (k < oldest) delete next[k];
  return next;
}

/** One repetition. `round` is true when this bead completes a mala. */
export function japaTap(s: JapaState, today: string): { state: JapaState; round: boolean } {
  const count = s.count + 1;
  const round = count >= s.beads;
  return {
    state: { ...s, count: round ? 0 : count, malas: round ? s.malas + 1 : s.malas, log: addToLog(s.log, today, 1) },
    round,
  };
}

/** Take back the last bead (also across a just-completed round). */
export function japaUndo(s: JapaState, today: string): JapaState {
  if (s.count > 0) return { ...s, count: s.count - 1, log: addToLog(s.log, today, -1) };
  if (s.malas > 0) return { ...s, count: s.beads - 1, malas: s.malas - 1, log: addToLog(s.log, today, -1) };
  return s;
}

/** Start a new sitting. Today's total and the streak are kept. */
export const japaReset = (s: JapaState): JapaState => ({ ...s, count: 0, malas: 0 });

/** Switching mantra or mala size starts a new round. */
export const japaSetMantra = (s: JapaState, mantra: JapaMantraId): JapaState => (s.mantra === mantra ? s : { ...s, mantra, count: 0, malas: 0 });
export const japaSetBeads = (s: JapaState, beads: JapaBeads): JapaState => (s.beads === beads ? s : { ...s, beads, count: 0, malas: 0 });

export const japaToday = (s: JapaState, today: string) => s.log[today] ?? 0;

/** Days in a row with some japa, ending today (or yesterday, if today hasn't started yet). */
export function japaStreak(log: Record<string, number>, today: string): number {
  let day = log[today] ? today : addDaysISO(today, -1);
  let n = 0;
  while (log[day]) {
    n += 1;
    day = addDaysISO(day, -1);
  }
  return n;
}

/** Validates a saved state (local storage is user-editable). */
export function japaParse(raw: unknown): JapaState {
  if (!raw || typeof raw !== 'object') return JAPA_INITIAL;
  const r = raw as Partial<Record<keyof JapaState, unknown>>;
  const mantra = JAPA_MANTRAS.some((m) => m.id === r.mantra) ? (r.mantra as JapaMantraId) : JAPA_INITIAL.mantra;
  const beads = (JAPA_BEADS as readonly unknown[]).includes(r.beads) ? (r.beads as JapaBeads) : JAPA_INITIAL.beads;
  const int = (v: unknown, max: number) => (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
  const log: Record<string, number> = {};
  if (r.log && typeof r.log === 'object') {
    for (const [k, v] of Object.entries(r.log as Record<string, unknown>)) {
      const n = int(v, 1_000_000);
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && n > 0) log[k] = n;
    }
  }
  return {
    mantra,
    beads,
    count: Math.min(int(r.count, 10_000), beads - 1),
    malas: int(r.malas, 1_000_000),
    log,
    sound: typeof r.sound === 'boolean' ? r.sound : true,
    vibrate: typeof r.vibrate === 'boolean' ? r.vibrate : true,
  };
}

/**
 * Bead layout for drawing the mala in a `size`×`size` box: the beads around a circle with the
 * larger guru bead (meru) at the top, bead 1 just to its right, going clockwise.
 */
export function malaLayout(beads: number, size: number) {
  const c = size / 2;
  const radius = size * 0.43;
  const step = (2 * Math.PI) / (beads + 1.5); // the meru takes a little more room than a bead
  const r = Math.min(size * 0.035, ((radius * step) / 2) * 0.82);
  // rounded so the server and every browser draw identical numbers (no hydration mismatch)
  const round = (v: number) => Math.round(v * 100) / 100;
  const at = (a: number) => ({ x: round(c + radius * Math.sin(a)), y: round(c - radius * Math.cos(a)) });
  return {
    center: c,
    radius,
    bead: round(r),
    meru: { ...at(0), r: round(r * 1.7) },
    beads: Array.from({ length: beads }, (_, i) => at((i + 1.25) * step)),
  };
}
