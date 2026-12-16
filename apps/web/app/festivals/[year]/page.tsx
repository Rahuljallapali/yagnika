import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { CalendarDays } from 'lucide-react';
import {
  FESTIVAL_NAMES,
  FESTIVAL_YEAR_MAX,
  FESTIVAL_YEAR_MIN,
  calendarDayDetail,
  festivalDay,
  FESTIVAL_SYMBOL,
  daysBetweenISO,
  festivalYear,
  todayIST,
  type CalendarDay,
} from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { dayShortL, monthLongL } from '@/lib/i18n/format';
import { festivalDays, festivalsPath, languageAlternates, localizedPath } from '@/lib/festivals';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/brand/Ornament';
import { SymbolIcon } from '@/components/panchang/CalendarSymbol';

type Params = { year: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const year = festivalYear((await params).year);
  const { locale, t, fmt } = await getI18n();
  if (!year) return { title: t.festivals.eyebrow };
  const title = fmt(t.festivals.metaYearTitle, { year });
  const description = fmt(t.festivals.metaYearDescription, { year });
  return { title, description, openGraph: { title, description }, alternates: languageAlternates(festivalsPath(year), locale) };
}

export default async function FestivalYearPage({ params }: { params: Promise<Params> }) {
  const year = festivalYear((await params).year);
  if (!year) notFound();
  const { locale, t, fmt } = await getI18n();
  const f = t.festivals;
  const c = t.calendar;
  const today = todayIST();
  const days = festivalDays(year);

  const months = new Map<number, CalendarDay[]>();
  for (const d of days) {
    const m = Number(d.iso.slice(5, 7)) - 1;
    months.set(m, [...(months.get(m) ?? []), d]);
  }
  const years = [year - 1, year, year + 1, year + 2].filter((y) => y >= FESTIVAL_YEAR_MIN && y <= FESTIVAL_YEAR_MAX);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={f.eyebrow} title={fmt(f.yearTitle, { year })} subtitle={fmt(f.yearSubtitle, { year })} />

      <nav aria-label={f.years} className="mt-5 flex flex-wrap gap-2">
        {years.map((y) => (
          <Link key={y} href={localizedPath(festivalsPath(y), locale)} aria-current={y === year ? 'page' : undefined} className={cn('chip', y === year && 'border-saffron bg-saffron text-white')}>
            {y}
          </Link>
        ))}
        <Link href={`/panchangam?date=${year}-01-01#year`} className="btn-ghost btn-sm">
          <CalendarDays className="h-4 w-4" aria-hidden /> {t.nav.panchangam}
        </Link>
      </nav>

      <div className="mt-8 space-y-8">
        {[...months].map(([m, list]) => (
          <section key={m} aria-labelledby={`m-${m}`}>
            <h2 id={`m-${m}`} className="font-heading text-lg font-bold text-vermilion">
              {monthLongL(m, locale)} {year}
            </h2>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white/80">
              {list.flatMap((d) =>
                d.festivals.map((id) => {
                  const n = daysBetweenISO(today, d.iso);
                  const symbol = FESTIVAL_SYMBOL[id];
                  return (
                    <li key={`${d.iso}-${id}`}>
                      <Link
                        href={localizedPath(festivalsPath(year, id), locale)}
                        className={cn('flex items-center gap-4 px-4 py-3 transition hover:bg-orange-50', n < 0 && 'opacity-70')}
                      >
                        <span className="flex w-12 shrink-0 flex-col items-center leading-tight">
                          <span className="text-2xl font-bold text-sandalwood">{Number(d.iso.slice(8, 10))}</span>
                          <span className="text-xs font-semibold text-muted uppercase">{dayShortL(d.weekday, locale)}</span>
                        </span>
                        {symbol && <SymbolIcon symbol={symbol} size={30} />}
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold text-sandalwood">{FESTIVAL_NAMES[id][locale]}</span>
                          <span className="block text-sm text-sandalwood-soft">{calendarDayDetail(festivalDay(d, id), locale)}</span>
                        </span>
                        <span className={cn('shrink-0 text-xs font-semibold', n < 0 ? 'text-muted' : 'text-vermilion')}>
                          {n < 0 ? f.past : n === 0 ? c.today : n === 1 ? c.tomorrow : n <= 60 ? fmt(c.inDays, { n }) : ''}
                        </span>
                      </Link>
                    </li>
                  );
                }),
              )}
            </ul>
          </section>
        ))}
      </div>

      <p className="hint mt-8">{f.note}</p>
    </div>
  );
}
