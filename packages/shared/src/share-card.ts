import { daySymbols, FESTIVAL_SYMBOL, type CalendarSymbol } from './calendar-symbols';
import { PANCHANG_LABELS } from './domain-i18n';
import { localizePanchang, PANCHANG_NAMES, type Locale } from './i18n';
import { getPanchang } from './panchang';
import {
  ADHIKA_LABEL,
  DAY_MARKER_NAMES,
  FESTIVAL_NAMES,
  LUNAR_MONTH_NAMES,
  MASAM_LABEL,
  calendarTithiName,
  festivalDay,
  samvatsaraHeading,
  teluguCalendarDays,
  type CalendarDay,
  type FestivalId,
} from './telugu-calendar';
import { formatTimeIST } from './time';

/**
 * A picture to share on WhatsApp: today's Panchangam or a festival. Each platform draws it in its
 * own way (canvas on the web, a captured view in the app) from this one description.
 */
export interface ShareCard {
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Festival / special-day names, shown in a highlight band */
  highlight?: string;
  symbols: CalendarSymbol[];
  rows: { label: string; value: string; note?: string; tone?: 'good' | 'bad' }[];
  /** A short paragraph (festival description) */
  text?: string;
  /** Shown at the bottom, e.g. "www.yagnika.co.in/festivals/2027/ugadi" */
  link: string;
}

export const SHARE_SITE = 'www.yagnika.co.in';

const until = (time: string, locale: Locale) => (locale === 'en' ? `${PANCHANG_LABELS.en.until} ${time}` : `${time} ${PANCHANG_LABELS[locale].until}`);

function masa(d: Pick<CalendarDay, 'month' | 'adhika'>, locale: Locale) {
  return `${d.adhika ? `${ADHIKA_LABEL[locale]} ` : ''}${LUNAR_MONTH_NAMES[locale][d.month]} ${MASAM_LABEL[locale]}`;
}

/** The Panchangam of one day at a place. `dateLabel` is the full date with weekday, formatted for display. */
export function panchangShareCard(o: {
  iso: string;
  lat: number;
  lng: number;
  locale: Locale;
  eyebrow: string;
  dateLabel: string;
  place?: string | null;
}): ShareCard {
  const { iso, lat, lng, locale } = o;
  const p = getPanchang(iso, lat, lng);
  const n = localizePanchang(p, locale);
  const L = PANCHANG_LABELS[locale];
  const day = teluguCalendarDays(iso, iso, lat, lng).find((d) => d.iso === iso);
  const highlight = day
    ? [...day.festivals.map((f) => FESTIVAL_NAMES[f][locale]), ...day.markers.map((m) => DAY_MARKER_NAMES[m][locale])].join(' · ')
    : '';
  const t = (d: Date) => until(formatTimeIST(d), locale);
  const w = (x: { start: Date; end: Date }) => `${formatTimeIST(x.start)} – ${formatTimeIST(x.end)}`;
  return {
    eyebrow: o.eyebrow,
    title: o.dateLabel,
    subtitle: [day ? `${samvatsaraHeading(day.samvatsara, locale)} · ${masa(day, locale)}` : '', o.place ?? ''].filter(Boolean).join('\n'),
    highlight: highlight || undefined,
    symbols: day ? daySymbols(day, 2) : [],
    rows: [
      { label: `${L.tithi} · ${n.paksha}`, value: n.tithiLabel, note: t(p.tithi.endsAt) },
      { label: L.nakshatra, value: n.nakshatra, note: t(p.nakshatra.endsAt) },
      { label: L.yoga, value: n.yoga, note: t(p.yoga.endsAt) },
      { label: L.karana, value: n.karana, note: t(p.karana.endsAt) },
      { label: `${L.sunrise} / ${L.sunset}`, value: `${formatTimeIST(p.sunrise)} / ${formatTimeIST(p.sunset)}` },
      { label: L.abhijit, value: w(p.abhijitMuhurat), tone: 'good' },
      { label: L.rahuKaal, value: w(p.rahuKaal), tone: 'bad' },
      { label: L.yamaganda, value: w(p.yamaganda), tone: 'bad' },
    ],
    link: SHARE_SITE,
  };
}

/** A festival on its day. `day` is a CalendarDay that has the festival. */
export function festivalShareCard(o: {
  id: FestivalId;
  day: CalendarDay;
  locale: Locale;
  eyebrow: string;
  title: string;
  dateLabel: string;
  about: string;
  labels: { masam: string; paksha: string; tithi: string; nakshatra: string };
  link: string;
}): ShareCard {
  const { locale, labels } = o;
  const d = festivalDay(o.day, o.id);
  const names = PANCHANG_NAMES[locale];
  return {
    eyebrow: o.eyebrow,
    title: o.title,
    subtitle: samvatsaraHeading(d.samvatsara, locale),
    highlight: o.dateLabel,
    symbols: [FESTIVAL_SYMBOL[o.id]],
    rows: [
      { label: labels.masam, value: masa(d, locale) },
      { label: labels.paksha, value: d.tithi <= 15 ? names.paksha.Shukla : names.paksha.Krishna },
      { label: labels.tithi, value: calendarTithiName(d, locale) },
      { label: labels.nakshatra, value: names.nakshatra[d.nakshatra - 1] },
    ],
    text: o.about,
    link: o.link,
  };
}
