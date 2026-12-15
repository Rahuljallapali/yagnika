/**
 * Indian Standard Time helpers. India uses a single, DST-free time zone (UTC+05:30), so we
 * format deterministically without relying on Intl time-zone data (keeps Hermes/Android safe).
 */
export const IST_OFFSET_MINUTES = 330;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Shifts a Date so that its UTC fields read as IST wall-clock fields. */
function istFields(date: Date) {
  const shifted = new Date(date.getTime() + IST_OFFSET_MINUTES * 60000);
  return {
    y: shifted.getUTCFullYear(),
    m: shifted.getUTCMonth(),
    d: shifted.getUTCDate(),
    h: shifted.getUTCHours(),
    min: shifted.getUTCMinutes(),
    dow: shifted.getUTCDay(),
  };
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "06:42 AM" */
export function formatTimeIST(input: Date | string): string {
  const { h, min } = istFields(new Date(input));
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${pad(h12)}:${pad(min)} ${suffix}`;
}

/** "Fri, 4 Dec 2026" */
export function formatDateIST(input: Date | string): string {
  const { y, m, d, dow } = istFields(new Date(input));
  return `${DAYS[dow]}, ${d} ${MONTHS[m]} ${y}`;
}

/** "Fri, 4 Dec · 06:42 AM" */
export function formatDateTimeIST(input: Date | string): string {
  const { m, d, dow } = istFields(new Date(input));
  return `${DAYS[dow]}, ${d} ${MONTHS[m]} · ${formatTimeIST(input)}`;
}

/**
 * "05:20 AM" — or "05:20 AM, 24 Apr" when the instant falls on a different IST date than
 * `refIsoDate`. Use for Panchang end times (a tithi often ends the next morning).
 */
export function formatTimeOnDayIST(input: Date | string, refIsoDate: string): string {
  const { y, m, d } = istFields(new Date(input));
  const iso = `${y}-${pad(m + 1)}-${pad(d)}`;
  return iso === refIsoDate ? formatTimeIST(input) : `${formatTimeIST(input)}, ${d} ${MONTHS[m]}`;
}

/** Today's civil date in IST as YYYY-MM-DD. */
export function todayIST(now: Date = new Date()): string {
  const { y, m, d } = istFields(now);
  return `${y}-${pad(m + 1)}-${pad(d)}`;
}

/** Adds whole days to a YYYY-MM-DD string. */
export function addDaysISO(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

/** Converts an IST date + "HH:MM" into a real instant. */
export function istDateTime(isoDate: string, hhmm: string): Date {
  return new Date(`${isoDate}T${hhmm}:00+05:30`);
}

/** Short labels for a date strip: { iso, day: "Fri", date: "4", month: "Dec" } */
export function dateStrip(startIso: string, count: number) {
  return Array.from({ length: count }, (_, i) => {
    const iso = addDaysISO(startIso, i);
    const [y, m, d] = iso.split('-').map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    return { iso, day: DAYS[dow], date: String(d), month: MONTHS[m - 1] };
  });
}

/**
 * Calendar month grid (Sunday-first) for a year + month (1-12): weeks of YYYY-MM-DD, with null
 * for the blank cells before the 1st and after the last day.
 */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array.from({ length: first }, () => null), ...Array.from({ length: days }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`)];
  while (cells.length % 7) cells.push(null);
  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7));
}

/** { year, month (1-12) } of a YYYY-MM-DD, shifted by `delta` months. */
export function shiftMonth(isoDate: string, delta: number): { year: number; month: number } {
  const [y, m] = isoDate.split('-').map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** "HH:MM" (24-hour) is a valid wall-clock time. */
export const isHHMM = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} hr${h > 1 ? 's' : ''}` : `${h} hr ${m} min`;
}

export function timeAgo(input: Date | string, now: Date = new Date()): string {
  const diff = Math.max(0, now.getTime() - new Date(input).getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
