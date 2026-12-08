import { todayIST, type ReportBucket } from '@yagnika/shared';

export type RangePreset = 'today' | 'week' | 'month' | 'lastmonth' | 'year' | 'custom';

export const PRESETS: { v: RangePreset; l: string }[] = [
  { v: 'today', l: 'Today' },
  { v: 'week', l: 'This week' },
  { v: 'month', l: 'This month' },
  { v: 'lastmonth', l: 'Last month' },
  { v: 'year', l: 'This year' },
  { v: 'custom', l: 'Custom' },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const d = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);
export const addDays = (s: string, n: number) => iso(new Date(d(s).getTime() + n * 86400000));
export const daysBetween = (a: string, b: string) => Math.round((d(b).getTime() - d(a).getTime()) / 86400000);

export interface ResolvedRange {
  preset: RangePreset;
  from: string;
  to: string;
  bucket: ReportBucket;
  /** The equal-length period just before, for comparisons */
  prevFrom: string;
  prevTo: string;
  label: string;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const shortDate = (s: string) => {
  const x = d(s);
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
};
/** Axis / table label for a period start. */
export function periodLabel(s: string, bucket: ReportBucket): string {
  const x = d(s);
  if (bucket === 'month') return `${MONTHS[x.getUTCMonth()]} ${x.getUTCFullYear()}`;
  if (bucket === 'week') return `Wk of ${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
  return `${x.getUTCDate()} ${MONTHS[x.getUTCMonth()]}`;
}

/** Date range (IST calendar days, inclusive) from `?range=&from=&to=&bucket=`. */
export function resolveRange(sp: { range?: string; from?: string; to?: string; bucket?: string }, fallback: RangePreset = 'month'): ResolvedRange {
  const today = todayIST();
  const t = d(today);
  const preset: RangePreset = PRESETS.some((p) => p.v === sp.range) ? (sp.range as RangePreset) : sp.from || sp.to ? 'custom' : fallback;
  let from = today;
  let to = today;
  if (preset === 'week') {
    const dow = (t.getUTCDay() + 6) % 7; // Monday = 0
    from = addDays(today, -dow);
  } else if (preset === 'month') {
    from = `${today.slice(0, 7)}-01`;
  } else if (preset === 'lastmonth') {
    const first = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() - 1, 1));
    from = iso(first);
    to = addDays(`${today.slice(0, 7)}-01`, -1);
  } else if (preset === 'year') {
    from = `${today.slice(0, 4)}-01-01`;
  } else if (preset === 'custom') {
    from = sp.from && ISO.test(sp.from) ? sp.from : `${today.slice(0, 7)}-01`;
    to = sp.to && ISO.test(sp.to) ? sp.to : today;
    if (to < from) [from, to] = [to, from];
    if (daysBetween(from, to) > 1095) from = addDays(to, -1095);
  }
  const span = daysBetween(from, to);
  const defaultBucket: ReportBucket = span <= 31 ? 'day' : span <= 120 ? 'week' : 'month';
  const bucket: ReportBucket = sp.bucket === 'day' || sp.bucket === 'week' || sp.bucket === 'month' ? sp.bucket : defaultBucket;
  // Day buckets over a long range would be unreadable — cap the number of bars.
  const safeBucket: ReportBucket = bucket === 'day' && span > 92 ? 'week' : bucket === 'week' && span > 730 ? 'month' : bucket;
  const prevTo = addDays(from, -1);
  const prevFrom = addDays(prevTo, -span);
  const label = from === to ? shortDate(from) : `${shortDate(from)} – ${shortDate(to)}`;
  return { preset, from, to, bucket: safeBucket, prevFrom, prevTo, label };
}
