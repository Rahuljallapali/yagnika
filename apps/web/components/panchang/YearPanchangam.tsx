'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  ADHIKA_LABEL,
  FESTIVAL_NAMES,
  LUNAR_MONTH_NAMES,
  PANCHANG_NAMES,
  monthGrid,
  samvatsaraHeading,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { dayShortL, formatDateL, monthNameL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

const YEAR_SPAN = 50;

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

/**
 * The whole year's Panchangam at a glance: 12 small months with festivals, Pournami, Amavasya and
 * Ekadashi marked, then the year's festival list. Every day links to its full Panchangam.
 */
export function YearPanchangam({
  lat,
  lng,
  initialYear,
  headingLevel = 'h2',
}: {
  lat: number;
  lng: number;
  initialYear?: number;
  headingLevel?: 'h2' | 'h3';
}) {
  const { locale, t, fmt } = useI18n();
  const c = t.calendar;
  const today = useMemo(() => todayIST(), []);
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(() => (initialYear && Math.abs(initialYear - thisYear) <= YEAR_SPAN ? initialYear : thisYear));

  const days = useMemo(() => yearDays(year, lat, lng), [year, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const samvatsaras = useMemo(() => [...new Set(days.map((d) => d.samvatsara))].map((i) => samvatsaraHeading(i, locale)), [days, locale]);
  const festivalDays = useMemo(() => days.filter((d) => d.festivals.length > 0), [days]);

  const names = PANCHANG_NAMES[locale];
  const tithiName = (d: CalendarDay) => (d.tithi === 30 ? names.amavasya : names.tithi[(d.tithi - 1) % 15]);
  const fest = (d: CalendarDay) => d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ');
  const dayHref = (iso: string) => `/panchangam?date=${iso}#month`;
  const H = headingLevel;

  return (
    <section aria-labelledby="year-panchangam" className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <H id="year-panchangam" className="text-2xl font-bold text-balance sm:text-3xl">
            {fmt(c.yearTitle, { year })}
          </H>
          <p className="mt-1 font-heading text-sm font-semibold text-vermilion">{samvatsaras.join(' → ')}</p>
          <p className="mt-1 max-w-2xl text-sm text-sandalwood-soft">{c.yearSubtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setYear((y) => y - 1)}
            disabled={year <= thisYear - YEAR_SPAN}
            aria-label={c.prevYear}
            title={c.prevYear}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden /> {year - 1}
          </button>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setYear((y) => y + 1)}
            disabled={year >= thisYear + YEAR_SPAN}
            aria-label={c.nextYear}
            title={c.nextYear}
          >
            {year + 1} <ChevronRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-sandalwood-soft" aria-label="Legend">
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-linear-to-br from-gold to-saffron" aria-hidden /> {c.legendFestival}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border-2 border-gold bg-white" aria-hidden /> {c.legendPurnima}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full bg-sandalwood" aria-hidden /> {c.legendAmavasya}
        </li>
        <li className="inline-flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-vermilion" aria-hidden /> {c.legendEkadashi}
        </li>
      </ul>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }, (_, m) => {
          const weeks = monthGrid(year, m + 1);
          const inMonth = days.filter((d) => Number(d.iso.slice(5, 7)) === m + 1);
          const masams = [...new Set(inMonth.map((d) => `${d.adhika ? 1 : 0}:${d.month}`))].map((k) => {
            const [a, mo] = k.split(':').map(Number);
            return `${a ? `${ADHIKA_LABEL[locale]} ` : ''}${LUNAR_MONTH_NAMES[locale][mo]}`;
          });
          return (
            <div key={m} className="card p-3">
              <div className="mb-2 flex items-baseline justify-between gap-2">
                <p className="font-heading font-bold text-sandalwood">
                  {monthNameL(m, locale)} {year}
                </p>
                <p className="truncate text-[11px] text-gold-deep">{masams.join(' – ')}</p>
              </div>
              <div className="grid grid-cols-7 text-center text-[10px] font-semibold text-gold-deep">
                {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                  <span key={d} className={cn(d === 0 && 'text-danger')}>
                    {dayShortL(d, locale).slice(0, 2)}
                  </span>
                ))}
              </div>
              <div className="mt-1 grid grid-cols-7 gap-y-0.5">
                {weeks.flat().map((iso, i) => {
                  if (!iso) return <span key={`e${i}`} />;
                  const d = byIso.get(iso);
                  const isFest = !!d?.festivals.length;
                  const purnima = d?.markers.includes('PURNIMA');
                  const amavasya = d?.markers.includes('AMAVASYA');
                  const ekadashi = d?.markers.includes('EKADASHI');
                  const label = d ? [formatDateL(`${iso}T12:00:00+05:30`, locale), tithiName(d), fest(d)].filter(Boolean).join(' · ') : iso;
                  return (
                    <Link
                      key={iso}
                      href={dayHref(iso)}
                      prefetch={false}
                      title={label}
                      aria-label={label}
                      className="group flex flex-col items-center justify-center py-0.5"
                    >
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold transition group-hover:ring-2 group-hover:ring-saffron/60',
                          isFest
                            ? 'bg-linear-to-br from-gold to-saffron text-white'
                            : amavasya
                              ? 'bg-sandalwood text-sand'
                              : purnima
                                ? 'border-2 border-gold bg-white text-sandalwood'
                                : new Date(`${iso}T12:00:00Z`).getUTCDay() === 0
                                  ? 'text-danger'
                                  : 'text-ink',
                          iso === today && 'ring-2 ring-vermilion ring-offset-1',
                        )}
                      >
                        {Number(iso.slice(8))}
                      </span>
                      <span className={cn('mt-0.5 h-1 w-1 rounded-full', ekadashi ? 'bg-vermilion' : 'bg-transparent')} aria-hidden />
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <section aria-labelledby="year-festivals" className="surface p-4 sm:p-5">
        <h3 id="year-festivals" className="font-heading text-lg font-bold text-sandalwood">
          {fmt(c.festivalsOfYear, { year })}
        </h3>
        <div className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 12 }, (_, m) => {
            const list = festivalDays.filter((d) => Number(d.iso.slice(5, 7)) === m + 1);
            if (list.length === 0) return null;
            return (
              <div key={m}>
                <p className="text-xs font-bold tracking-widest text-gold-deep uppercase">
                  {monthNameL(m, locale)} {year}
                </p>
                <ul className="mt-1 space-y-0.5">
                  {list.map((d) => (
                    <li key={d.iso}>
                      <Link href={dayHref(d.iso)} prefetch={false} className="flex gap-2 text-sm hover:text-saffron">
                        <span className="w-14 shrink-0 font-semibold text-sandalwood tabular-nums">
                          {Number(d.iso.slice(8))} {dayShortL(new Date(`${d.iso}T12:00:00Z`).getUTCDay(), locale)}
                        </span>
                        <span className={cn('font-semibold', d.iso < today ? 'text-muted' : 'text-vermilion')}>{fest(d)}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </section>
  );
}
