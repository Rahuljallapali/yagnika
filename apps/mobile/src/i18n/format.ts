/**
 * Localised formatting — mirrors apps/web/lib/i18n/format.ts so dates, durations and prices read
 * the same in the app and on the website. Month / weekday names are fixed tables (not Intl): Hermes
 * ships without full ICU locale data, so Intl date names would silently fall back to English.
 */
import { formatTimeIST, IST_OFFSET_MINUTES, type Locale } from '@yagnika/shared';

const MONTHS_SHORT: Record<Locale, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  te: ['జన', 'ఫిబ్ర', 'మార్చి', 'ఏప్రి', 'మే', 'జూన్', 'జులై', 'ఆగ', 'సెప్టెం', 'అక్టో', 'నవం', 'డిసెం'],
  hi: ['जन॰', 'फ़र॰', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुल॰', 'अग॰', 'सित॰', 'अक्टू॰', 'नव॰', 'दिस॰'],
};
const MONTHS_LONG: Record<Locale, readonly string[]> = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  te: ['జనవరి', 'ఫిబ్రవరి', 'మార్చి', 'ఏప్రిల్', 'మే', 'జూన్', 'జులై', 'ఆగస్టు', 'సెప్టెంబర్', 'అక్టోబర్', 'నవంబర్', 'డిసెంబర్'],
  hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'],
};
const DAYS_SHORT: Record<Locale, readonly string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  te: ['ఆది', 'సోమ', 'మంగళ', 'బుధ', 'గురు', 'శుక్ర', 'శని'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
};

const DAYS_LONG: Record<Locale, readonly string[]> = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  te: ['ఆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం'],
  hi: ['रविवार', 'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार'],
};

/** "Sunday, 20 December 2026" for a YYYY-MM-DD date. */
export function formatDayLongL(isoDate: string, locale: Locale): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${DAYS_LONG[locale][dow]}, ${d} ${MONTHS_LONG[locale][m - 1]} ${y}`;
}

function istParts(input: Date | string) {
  const d = new Date(new Date(input).getTime() + IST_OFFSET_MINUTES * 60000);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() };
}

/** "Fri, 4 Dec 2026" / "శుక్ర, 4 డిసెం 2026" */
export function formatDateL(input: Date | string, locale: Locale): string {
  const { y, m, d, dow } = istParts(input);
  return `${DAYS_SHORT[locale][dow]}, ${d} ${MONTHS_SHORT[locale][m]} ${y}`;
}

/** "4 Dec 2026" (no weekday) */
export function formatShortDateL(input: Date | string, locale: Locale): string {
  const { y, m, d } = istParts(input);
  return `${d} ${MONTHS_SHORT[locale][m]} ${y}`;
}

/** "Fri, 4 Dec · 06:42 AM" */
export function formatDateTimeL(input: Date | string, locale: Locale): string {
  const { m, d, dow } = istParts(input);
  return `${DAYS_SHORT[locale][dow]}, ${d} ${MONTHS_SHORT[locale][m]} · ${formatTimeIST(input)}`;
}

/** Time, with ", 5 Dec" appended when it falls on a different IST day than `refIsoDate`. */
export function formatTimeOnDayL(input: Date | string, refIsoDate: string, locale: Locale): string {
  const { y, m, d } = istParts(input);
  const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return iso === refIsoDate ? formatTimeIST(input) : `${formatTimeIST(input)}, ${d} ${MONTHS_SHORT[locale][m]}`;
}

/** Date-strip labels for an ISO date: { day: "శుక్ర", date: "4", month: "డిసెం" } */
export function dayLabels(isoDate: string, locale: Locale) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { day: DAYS_SHORT[locale][dow], date: String(d), month: MONTHS_SHORT[locale][m - 1] };
}

/** Month name (0-based month), long form: "December" / "డిసెంబర్". */
export const monthNameL = (month0: number, locale: Locale) => MONTHS_LONG[locale][month0];
/** Month name (0-based month), short form. */
export const monthShortL = (month0: number, locale: Locale) => MONTHS_SHORT[locale][month0];

/** Short weekday name, 0 = Sunday. */
export const dayShortL = (dow: number, locale: Locale) => DAYS_SHORT[locale][dow];

/** "December 2026" for a "YYYY-MM" key. */
export function monthKeyLabelL(key: string, locale: Locale): string {
  const [y, m] = key.split('-').map(Number);
  return `${MONTHS_LONG[locale][m - 1]} ${y}`;
}

/** IST "YYYY-MM" of an instant. */
export function istMonthKey(input: Date | string): string {
  const { y, m } = istParts(input);
  return `${y}-${String(m + 1).padStart(2, '0')}`;
}

/** "2 hrs 30 min" in the active language. */
export function formatDurationL(minutes: number, locale: Locale): string {
  const h = Math.floor(minutes / 60);
  const min = minutes % 60;
  const u = {
    en: { h: (n: number) => `${n} hr${n > 1 ? 's' : ''}`, m: (n: number) => `${n} min` },
    te: { h: (n: number) => `${n} గం.`, m: (n: number) => `${n} ని.` },
    hi: { h: (n: number) => `${n} घं.`, m: (n: number) => `${n} मि.` },
  }[locale];
  if (h === 0) return u.m(min);
  return min === 0 ? u.h(h) : `${u.h(h)} ${u.m(min)}`;
}

const HOURS_WORD: Record<Locale, string> = { en: 'hrs', te: 'గంటలు', hi: 'घंटे' };

/**
 * A pooja's length: "2 hrs", or a range when it depends on the rituals chosen
 * ("1–3 hrs" / "1–3 గంటలు" / "1–3 घंटे"; "45 min – 2 hrs" when not whole hours).
 */
export function formatPoojaDurationL(p: { duration_minutes: number; duration_max_minutes?: number | null }, locale: Locale): string {
  const min = p.duration_minutes;
  const max = p.duration_max_minutes;
  if (!max || max <= min) return formatDurationL(min, locale);
  if (min % 60 === 0 && max % 60 === 0) return `${min / 60}–${max / 60} ${HOURS_WORD[locale]}`;
  return `${formatDurationL(min, locale)} – ${formatDurationL(max, locale)}`;
}

const ONWARDS: Record<Locale, (amount: string) => string> = {
  en: (a) => `${a} onwards`,
  te: (a) => `${a} నుండి`,
  hi: (a) => `${a} से`,
};

/** "₹5,000 onwards" for variable-price poojas, else "₹5,000" (`amount` already formatted). */
export function formatStartingPriceL(amount: string, priceVaries: boolean | null | undefined, locale: Locale): string {
  return priceVaries ? ONWARDS[locale](amount) : amount;
}

/** "5m ago" style relative time. */
export function timeAgoL(input: Date | string, locale: Locale, now: Date = new Date()): string {
  const mins = Math.floor(Math.max(0, now.getTime() - new Date(input).getTime()) / 60000);
  const L = {
    en: { now: 'just now', m: (n: number) => `${n}m ago`, h: (n: number) => `${n}h ago`, d: (n: number) => `${n}d ago` },
    te: { now: 'ఇప్పుడే', m: (n: number) => `${n} ని. క్రితం`, h: (n: number) => `${n} గం. క్రితం`, d: (n: number) => `${n} రోజుల క్రితం` },
    hi: { now: 'अभी', m: (n: number) => `${n} मि. पहले`, h: (n: number) => `${n} घं. पहले`, d: (n: number) => `${n} दिन पहले` },
  }[locale];
  if (mins < 1) return L.now;
  if (mins < 60) return L.m(mins);
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return L.h(hrs);
  return L.d(Math.floor(hrs / 24));
}

/**
 * Bookings store an English muhurat label ("07:00 AM – 09:30 AM · Includes Abhijit Muhurat").
 * Outside English only the time window is shown.
 */
export function muhuratLabelL(label: string, locale: Locale): string {
  return locale === 'en' ? label : label.split(' · ')[0];
}

/** Replaces `{name}` placeholders. Unknown placeholders are left as-is. */
export function fmt(template: string, vars: Record<string, string | number> = {}): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export interface PluralForms {
  one: string;
  other: string;
}

/**
 * Picks the plural form for `n` and interpolates `{n}`. English, Telugu and Hindi all use
 * "one" for exactly 1 in cardinal plurals (Hindi also for 0, which reads naturally either way),
 * so no Intl.PluralRules (unavailable on some Hermes builds) is needed.
 */
export function plural(locale: Locale, n: number, forms: PluralForms, vars: Record<string, string | number> = {}): string {
  const one = locale === 'hi' ? n === 0 || n === 1 : n === 1;
  return fmt(one ? forms.one : forms.other, { n, ...vars });
}
