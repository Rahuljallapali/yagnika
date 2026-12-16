'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  CALENDAR_INFO,
  DAY_MARKER_NAMES,
  FESTIVAL_NAMES,
  calendarDayDetail,
  calendarInfoDays,
  calendarTithiName,
  monthGrid,
  samvatsaraHeading,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
  type CalendarInfo,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { dayShortL, formatDateL, monthLongL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

const YEAR_SPAN = 50;
type Period = number | 'year'; // month index 0..11, or the whole year

/** A year takes ~80 ms to compute; keep the last few (per year and city) so repeat renders are instant. */
const cache = new Map<string, CalendarDay[]>();
function yearDays(year: number, lat: number, lng: number): CalendarDay[] {
  const key = `${year}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
  let days = cache.get(key);
  if (!days) {
    days = teluguCalendarDays(`${year}-01-01`, `${year}-12-31`, lat, lng);
    if (cache.size >= 24) cache.delete(cache.keys().next().value as string);
    cache.set(key, days);
  }
  return days;
}

const monthOf = (iso: string) => Number(iso.slice(5, 7)) - 1;
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/**
 * The year's Panchangam, one month at a time: pick a month (or the whole year) and what to see —
 * festivals, Ekadashi, Pournami, Amavasya, Pradosham, Sankashti or every day. Days link to their full Panchangam.
 */
export function YearPanchangam({
  lat,
  lng,
  initialYear,
  initialMonth,
  headingLevel = 'h2',
}: {
  lat: number;
  lng: number;
  initialYear?: number;
  /** 0..11 */
  initialMonth?: number;
  headingLevel?: 'h2' | 'h3';
}) {
  const { locale, t, fmt } = useI18n();
  const c = t.calendar;
  const today = useMemo(() => todayIST(), []);
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(() => (initialYear && Math.abs(initialYear - thisYear) <= YEAR_SPAN ? initialYear : thisYear));
  const [period, setPeriod] = useState<Period>(() => initialMonth ?? (year === thisYear ? monthOf(today) : 0));
  const [info, setInfo] = useState<CalendarInfo>('FESTIVALS');
  const [pickerOpen, setPickerOpen] = useState(false);

  const days = useMemo(() => yearDays(year, lat, lng), [year, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const samvatsaras = useMemo(() => [...new Set(days.map((d) => d.samvatsara))].map((i) => samvatsaraHeading(i, locale)), [days, locale]);
  const inPeriod = useMemo(() => (period === 'year' ? days : days.filter((d) => monthOf(d.iso) === period)), [days, period]);
  // "Every day" for a whole year would be 365 rows — show festivals instead until a month is picked.
  const effectiveInfo: CalendarInfo = info === 'ALL' && period === 'year' ? 'FESTIVALS' : info;
  const listed = useMemo(() => calendarInfoDays(inPeriod, effectiveInfo), [inPeriod, effectiveInfo]);
  const matches = useMemo(() => new Set(listed.map((d) => d.iso)), [listed]);

  const infoLabel = (k: CalendarInfo) =>
    k === 'FESTIVALS'
      ? c.infoFestivals
      : k === 'ALL'
        ? c.infoAll
        : k === 'PURNIMA'
          ? c.legendPurnima
          : k === 'AMAVASYA'
            ? c.legendAmavasya
            : k === 'EKADASHI'
              ? c.legendEkadashi
              : DAY_MARKER_NAMES[k][locale];
  const periodLabel = period === 'year' ? `${c.wholeYear} ${year}` : `${monthLongL(period, locale)} ${year}`;
  const fest = (d: CalendarDay) => d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ');
  const dayHref = (iso: string) => `/panchangam?date=${iso}#month`;
  const H = headingLevel;

  return (
    <section aria-labelledby="year-panchangam" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <H id="year-panchangam" className="text-2xl font-bold text-balance sm:text-3xl">
            {fmt(c.yearTitle, { year })}
          </H>
          <p className="mt-1 font-heading text-sm font-semibold text-vermilion">{samvatsaras.join(' → ')}</p>
          <p className="mt-1 max-w-2xl text-sm text-sandalwood-soft">{c.yearSubtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => setYear((y) => y - 1)} disabled={year <= thisYear - YEAR_SPAN} aria-label={c.prevYear} title={c.prevYear}>
            <ChevronLeft className="h-4 w-4" aria-hidden /> {year - 1}
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => setYear((y) => y + 1)} disabled={year >= thisYear + YEAR_SPAN} aria-label={c.nextYear} title={c.nextYear}>
            {year + 1} <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      {/* pickers */}
      <div className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:p-5">
        <MonthPicker
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          label={periodLabel}
          chooseLabel={c.chooseMonth}
          wholeYearLabel={c.wholeYear}
          year={year}
          period={period}
          currentMonth={year === thisYear ? monthOf(today) : -1}
          monthName={(m) => monthLongL(m, locale)}
          onPick={(p) => {
            setPeriod(p);
            setPickerOpen(false);
          }}
        />
        <fieldset className="min-w-0 flex-1">
          <legend className="label">{c.show}</legend>
          <div className="flex flex-wrap gap-1.5">
            {CALENDAR_INFO.filter((k) => k !== 'ALL' || period !== 'year').map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={effectiveInfo === k} onClick={() => setInfo(k)}>
                {infoLabel(k)}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <div className={cn('grid items-start gap-5', period !== 'year' && 'lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]')}>
        {period !== 'year' && (
          <MonthGrid
            year={year}
            month0={period}
            byIso={byIso}
            today={today}
            matches={effectiveInfo === 'ALL' ? null : matches}
            dayHref={dayHref}
            title={periodLabel}
            legend={{ festival: c.legendFestival, purnima: c.legendPurnima, amavasya: c.legendAmavasya, ekadashi: c.legendEkadashi }}
          />
        )}

        <section aria-labelledby="year-list" className="surface p-4 sm:p-5">
          <h3 id="year-list" className="font-heading text-lg font-bold text-sandalwood">
            {infoLabel(effectiveInfo)} · {periodLabel}
          </h3>
          {listed.length === 0 ? (
            <p className="mt-3 text-sm text-sandalwood-soft">{fmt(c.nothingIn, { period: periodLabel })}</p>
          ) : (
            <ul className={cn('mt-3', period === 'year' && 'sm:columns-2 sm:gap-8 xl:columns-3')}>
              {listed.map((d, i) => {
                const newMonth = period === 'year' && (i === 0 || monthOf(listed[i - 1].iso) !== monthOf(d.iso));
                const title =
                  effectiveInfo === 'FESTIVALS' || (effectiveInfo === 'ALL' && d.festivals.length)
                    ? fest(d)
                    : effectiveInfo === 'ALL'
                      ? calendarTithiName(d, locale)
                      : infoLabel(effectiveInfo);
                return (
                  <li key={d.iso} className="break-inside-avoid border-b border-dashed border-line py-2">
                    {newMonth && <p className="mb-1 text-xs font-bold tracking-widest text-gold-deep uppercase">{monthLongL(monthOf(d.iso), locale)}</p>}
                    <Link href={dayHref(d.iso)} prefetch={false} className="group flex gap-3">
                      <span className={cn('w-12 shrink-0 text-center font-heading leading-tight', d.iso === today ? 'text-vermilion' : 'text-sandalwood')}>
                        <span className="block text-xl font-bold tabular-nums">{Number(d.iso.slice(8))}</span>
                        <span className={cn('block text-[11px] font-semibold', weekdayOf(d.iso) === 0 ? 'text-danger' : 'text-gold-deep')}>
                          {dayShortL(weekdayOf(d.iso), locale)}
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className={cn('block font-semibold group-hover:text-saffron', d.iso < today ? 'text-muted' : 'text-vermilion')}>{title}</span>
                        <span className="block text-xs text-sandalwood-soft">{calendarDayDetail(d, locale)}</span>
                        {effectiveInfo !== 'FESTIVALS' && effectiveInfo !== 'ALL' && d.festivals.length > 0 && (
                          <span className="block text-xs font-semibold text-saffron-dark">{fest(d)}</span>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
}

/** "March 2027 ▾" — opens a grid of the 12 months and "Whole year". */
function MonthPicker({
  open,
  onOpenChange,
  label,
  chooseLabel,
  wholeYearLabel,
  year,
  period,
  currentMonth,
  monthName,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  chooseLabel: string;
  wholeYearLabel: string;
  year: number;
  period: Period;
  currentMonth: number;
  monthName: (m: number) => string;
  onPick: (p: Period) => void;
}) {
  const box = useRef<HTMLDivElement>(null);

  // Close on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={box} className="relative shrink-0">
      <span className="label" id="month-picker-label">
        {chooseLabel}
      </span>
      <button
        type="button"
        className="btn-outline w-full justify-between sm:w-60"
        aria-haspopup="true"
        aria-expanded={open}
        aria-labelledby="month-picker-label month-picker-value"
        onClick={() => onOpenChange(!open)}
      >
        <span className="inline-flex items-center gap-2" id="month-picker-value">
          <CalendarDays className="h-4 w-4 text-saffron" aria-hidden /> {label}
        </span>
        <ChevronDown className={cn('h-4 w-4 transition', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 z-30 mt-2 w-72 rounded-2xl border border-line bg-white p-3 shadow-xl" role="group" aria-label={chooseLabel}>
          <p className="mb-2 text-center font-heading font-bold text-sandalwood">{year}</p>
          <div className="grid grid-cols-3 gap-1.5">
            {Array.from({ length: 12 }, (_, m) => (
              <button
                key={m}
                type="button"
                aria-pressed={period === m}
                onClick={() => onPick(m)}
                className={cn(
                  'rounded-lg px-2 py-2 text-sm font-semibold transition',
                  period === m ? 'bg-saffron text-white' : 'text-sandalwood hover:bg-sand',
                  m === currentMonth && period !== m && 'ring-1 ring-vermilion',
                )}
              >
                {monthName(m)}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-pressed={period === 'year'}
            onClick={() => onPick('year')}
            className={cn(
              'mt-2 w-full rounded-lg px-2 py-2 text-sm font-semibold transition',
              period === 'year' ? 'bg-saffron text-white' : 'border border-line text-sandalwood hover:bg-sand',
            )}
          >
            {wholeYearLabel}
          </button>
        </div>
      )}
    </div>
  );
}

/** One month: date, tithi and festival in each cell; the chosen kind of day is highlighted. */
function MonthGrid({
  year,
  month0,
  byIso,
  today,
  matches,
  dayHref,
  title,
  legend,
}: {
  year: number;
  month0: number;
  byIso: Map<string, CalendarDay>;
  today: string;
  matches: Set<string> | null;
  dayHref: (iso: string) => string;
  title: string;
  legend: { festival: string; purnima: string; amavasya: string; ekadashi: string };
}) {
  const { locale } = useI18n();
  const weeks = monthGrid(year, month0 + 1);
  return (
    <div className="card p-3 sm:p-4">
      <p className="mb-2 font-heading text-lg font-bold text-sandalwood">{title}</p>
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-gold-deep">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <span key={d} className={cn(d === 0 && 'text-danger')}>
            {dayShortL(d, locale)}
          </span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {weeks.flat().map((iso, i) => {
          if (!iso) return <span key={`e${i}`} />;
          const d = byIso.get(iso);
          const isFest = !!d?.festivals.length;
          const purnima = d?.markers.includes('PURNIMA');
          const amavasya = d?.markers.includes('AMAVASYA');
          const ekadashi = d?.markers.includes('EKADASHI');
          const hit = matches?.has(iso);
          const festName = d ? d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ') : '';
          const label = d ? [formatDateL(`${iso}T12:00:00+05:30`, locale), calendarTithiName(d, locale), festName].filter(Boolean).join(' · ') : iso;
          return (
            <Link
              key={iso}
              href={dayHref(iso)}
              prefetch={false}
              title={label}
              aria-label={label}
              className={cn(
                'flex min-h-16 flex-col items-center rounded-lg border px-0.5 py-1 text-center transition hover:border-saffron sm:min-h-20',
                hit ? 'border-saffron bg-saffron/10' : 'border-line/70 bg-white',
                matches && !hit && 'opacity-60',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold',
                  isFest
                    ? 'bg-linear-to-br from-gold to-saffron text-white'
                    : amavasya
                      ? 'bg-sandalwood text-sand'
                      : purnima
                        ? 'border-2 border-gold bg-white text-sandalwood'
                        : weekdayOf(iso) === 0
                          ? 'text-danger'
                          : 'text-ink',
                  iso === today && 'ring-2 ring-vermilion ring-offset-1',
                )}
              >
                {Number(iso.slice(8))}
              </span>
              {d && <span className="mt-0.5 line-clamp-1 text-[10px] leading-tight text-sandalwood-soft">{calendarTithiName(d, locale)}</span>}
              {isFest && <span className="line-clamp-2 text-[10px] leading-tight font-semibold text-vermilion">{festName}</span>}
              {ekadashi && !isFest && <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-vermilion" aria-hidden />}
            </Link>
          );
        })}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-sandalwood-soft" aria-label="Legend">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-linear-to-br from-gold to-saffron" aria-hidden /> {legend.festival}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border-2 border-gold bg-white" aria-hidden /> {legend.purnima}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-sandalwood" aria-hidden /> {legend.amavasya}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-vermilion" aria-hidden /> {legend.ekadashi}
        </li>
      </ul>
    </div>
  );
}
