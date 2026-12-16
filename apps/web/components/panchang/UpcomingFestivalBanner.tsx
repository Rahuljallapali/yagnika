'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { ArrowRight, CalendarHeart } from 'lucide-react';
import { FESTIVAL_NAMES, calendarDayDetail, daySymbols, festivalDay, festivalSlug, daysBetweenISO, poojasForDay, todayIST, upcomingFestivalDays } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';
import { SymbolIcon } from './CalendarSymbol';

const LOOK_AHEAD_DAYS = 45;

/**
 * "Coming up" — the next festival within ~6 weeks, with buttons to book the poojas done on it
 * (the date is carried to the booking form).
 */
export function UpcomingFestivalBanner({ lat, lng, poojas }: { lat: number; lng: number; poojas: { slug: string; name: string }[] }) {
  const { locale, t, fmt } = useI18n();
  const c = t.calendar;
  const today = useMemo(() => todayIST(), []);
  const day = useMemo(() => upcomingFestivalDays(today, LOOK_AHEAD_DAYS, lat, lng)[0] ?? null, [today, lat, lng]);
  if (!day) return null;

  const names = new Map(poojas.map((p) => [p.slug, p.name]));
  const book = poojasForDay(day, 3).filter((s) => names.has(s));
  const festival = day.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ');
  const n = daysBetweenISO(today, day.iso);
  const when = n <= 0 ? c.today : n === 1 ? c.tomorrow : fmt(c.inDays, { n });
  const symbol = daySymbols(day, 1)[0];

  return (
    <section aria-labelledby="coming-up" className="relative overflow-hidden rounded-2xl border border-gold/60 bg-linear-to-r from-orange-50 via-white to-amber-50 p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-gold/50 bg-white shadow-inner">
            {symbol ? <SymbolIcon symbol={symbol} size={40} /> : <CalendarHeart className="h-8 w-8 text-saffron" aria-hidden />}
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold tracking-widest text-gold-deep uppercase">
              {c.comingUp} · <span className="text-vermilion">{when}</span>
            </p>
            <h2 id="coming-up" className="font-heading text-xl font-bold text-sandalwood sm:text-2xl">
              <Link href={`/festivals/${day.iso.slice(0, 4)}/${festivalSlug(day.festivals[0])}`} className="hover:text-saffron hover:underline">
                {festival}
              </Link>
            </h2>
            <p className="text-sm text-sandalwood-soft">
              {formatDateL(`${day.iso}T12:00:00+05:30`, locale)} · {calendarDayDetail(festivalDay(day, day.festivals[0]), locale)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 sm:max-w-[45%] sm:justify-end">
          {book.length > 0 ? (
            book.slice(0, 2).map((slug, i) => (
              <Link key={slug} href={`/poojas/${slug}?date=${day.iso}`} className={i === 0 ? 'btn-primary btn-sm' : 'btn-outline btn-sm'}>
                {c.book}: {names.get(slug)} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            ))
          ) : (
            <Link href="/poojas" className="btn-primary btn-sm">
              {fmt(c.bookPandit, { festival })} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          )}
          <a href="#year" className="btn-ghost btn-sm">
            {c.allFestivals}
          </a>
        </div>
      </div>
    </section>
  );
}
