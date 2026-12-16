'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  CALENDAR_INFO,
  DAY_MARKER_NAMES,
  FESTIVAL_NAMES,
  calendarDayDetail,
  festivalDay,
  calendarInfoDays,
  calendarTithiName,
  daySymbols,
  poojasForDay,
  MARKER_SYMBOL,
  monthGrid,
  samvatsaraHeading,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
  type CalendarInfo,
  type CalendarSymbol,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { SymbolIcon, Thoranam } from './CalendarSymbol';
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

/** The symbol shown on each "Show" choice (none for "Every day"). */
const INFO_SYMBOL: Partial<Record<CalendarInfo, CalendarSymbol>> = { FESTIVALS: 'DIYA', ...MARKER_SYMBOL };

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
  poojas = [],
}: {
  lat: number;
  lng: number;
  initialYear?: number;
  /** 0..11 */
  initialMonth?: number;
  /** Active catalog poojas (slug + localized name) — festival rows get "Book" links for the ones done on that day. */
  poojas?: { slug: string; name: string }[];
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
  const poojaNames = useMemo(() => new Map(poojas.map((p) => [p.slug, p.name])), [poojas]);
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
                {INFO_SYMBOL[k] && <SymbolIcon symbol={INFO_SYMBOL[k]} size={18} />}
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
            legend={(['FESTIVALS', 'PURNIMA', 'AMAVASYA', 'EKADASHI', 'PRADOSHAM', 'SANKASHTI'] as const).map((k) => ({
              symbol: INFO_SYMBOL[k] as CalendarSymbol,
              label: k === 'FESTIVALS' ? c.legendFestival : infoLabel(k),
            }))}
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
                      <span className="flex w-7 shrink-0 justify-center pt-1">
                        {(() => {
                          const sym = effectiveInfo === 'FESTIVALS' || effectiveInfo === 'ALL' ? daySymbols(d, 1)[0] : INFO_SYMBOL[effectiveInfo];
                          return sym ? <SymbolIcon symbol={sym} size={26} /> : null;
                        })()}
                      </span>
                      <span className="min-w-0">
                        <span className={cn('block font-semibold group-hover:text-saffron', d.iso < today ? 'text-muted' : 'text-vermilion')}>{title}</span>
                        <span className="block text-xs text-sandalwood-soft">{calendarDayDetail(d.festivals[0] ? festivalDay(d, d.festivals[0]) : d, locale)}</span>
                        {effectiveInfo !== 'FESTIVALS' && effectiveInfo !== 'ALL' && d.festivals.length > 0 && (
                          <span className="block text-xs font-semibold text-saffron-dark">{fest(d)}</span>
                        )}
                      </span>
                    </Link>
                    {d.iso >= today &&
                      (() => {
                        const book = poojasForDay(d, 2).filter((slug) => poojaNames.has(slug));
                        return book.length > 0 && (d.festivals.length > 0 || effectiveInfo !== 'ALL') ? (
                          <div className="mt-1.5 flex flex-wrap gap-1.5 pl-[6.25rem]">
                            {book.map((slug) => (
                              <Link
                                key={slug}
                                href={`/poojas/${slug}?date=${d.iso}`}
                                className="inline-flex items-center gap-1 rounded-full border border-saffron/50 bg-white px-2.5 py-0.5 text-xs font-semibold text-saffron-dark hover:bg-saffron hover:text-white"
                              >
                                {c.book}: {poojaNames.get(slug)}
                              </Link>
                            ))}
                          </div>
                        ) : null;
                      })()}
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

/** One month, drawn like a traditional Telugu calendar: a thoranam on top, and in every day the date,
 *  tithi, festival and its symbol (full moon, namam, diya, kite …). The chosen kind of day is ringed. */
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
  legend: { symbol: CalendarSymbol; label: string }[];
}) {
  const { locale } = useI18n();
  const weeks = monthGrid(year, month0 + 1);
  return (
    <div className="card overflow-hidden">
      <Thoranam />
      <div className="p-3 pt-1 sm:p-4 sm:pt-2">
        <p className="mb-2 text-center font-heading text-xl font-bold text-vermilion">{title}</p>
        <div className="grid grid-cols-7 overflow-hidden rounded-t-lg bg-sandalwood text-center text-xs font-bold text-sand">
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <span key={d} className={cn('py-1.5', d === 0 && 'bg-vermilion text-white')}>
              {dayShortL(d, locale)}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-px border border-t-0 border-gold/50 bg-gold/40">
          {weeks.flat().map((iso, i) => {
            if (!iso) return <span key={`e${i}`} className="bg-parchment/60" />;
            const d = byIso.get(iso);
            const isFest = !!d?.festivals.length;
            const purnima = !!d?.markers.includes('PURNIMA');
            const amavasya = !!d?.markers.includes('AMAVASYA');
            const symbols = d ? daySymbols(d, 2) : [];
            const hit = matches?.has(iso);
            const sunday = weekdayOf(iso) === 0;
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
                  'relative flex min-h-[4.5rem] flex-col p-1 transition hover:z-10 hover:shadow-[inset_0_0_0_2px_var(--color-saffron)] sm:min-h-24 sm:p-1.5',
                  amavasya ? 'bg-stone-200' : purnima ? 'bg-amber-100' : isFest ? 'bg-orange-50' : 'bg-white',
                  hit && 'z-10 shadow-[inset_0_0_0_2px_var(--color-saffron)]',
                )}
              >
                <span className="flex items-start justify-between gap-0.5">
                  <span
                    className={cn(
                      'font-heading text-base leading-none font-bold sm:text-xl',
                      sunday || isFest ? 'text-vermilion' : 'text-sandalwood',
                      iso === today && 'rounded-md bg-vermilion px-1 py-0.5 text-white',
                    )}
                  >
                    {Number(iso.slice(8))}
                  </span>
                  <span className="flex -space-x-1">
                    {symbols.map((s, k) => (
                      <SymbolIcon key={s} symbol={s} size={20} className={cn('sm:h-6 sm:w-6', k > 0 && 'hidden sm:block')} />
                    ))}
                  </span>
                </span>
                {d && <span className="mt-auto line-clamp-1 text-[10px] leading-tight text-sandalwood-soft sm:text-[11px]">{calendarTithiName(d, locale)}</span>}
                {isFest && <span className="line-clamp-2 text-[10px] leading-tight font-bold text-vermilion sm:text-[11px]">{festName}</span>}
              </Link>
            );
          })}
        </div>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-sandalwood-soft" aria-label="Legend">
          {legend.map((l) => (
            <li key={l.symbol} className="inline-flex items-center gap-1.5">
              <SymbolIcon symbol={l.symbol} size={18} /> {l.label}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
