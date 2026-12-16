import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CalendarDays, ChevronLeft } from 'lucide-react';
import {
  FESTIVAL_ABOUT,
  FESTIVAL_NAMES,
  FESTIVAL_POOJAS,
  FESTIVAL_SYMBOL,
  FESTIVAL_YEAR_MAX,
  FESTIVAL_YEAR_MIN,
  LUNAR_MONTH_NAMES,
  ADHIKA_LABEL,
  PANCHANG_NAMES,
  calendarDayDetail,
  festivalDay,
  calendarTithiName,
  daysBetweenISO,
  festivalFromSlug,
  festivalSlug,
  festivalShareCard,
  SHARE_SITE,
  festivalYear,
  localized,
  samvatsaraHeading,
  todayIST,
  validBookingDate,
  type CalendarDay,
  type FestivalId,
  type Locale,
} from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDayLongL, monthLongL } from '@/lib/i18n/format';
import { festivalDates, festivalDays, festivalsPath, languageAlternates, localizedPath } from '@/lib/festivals';
import { cn } from '@/lib/utils';
import { SymbolIcon, Thoranam } from '@/components/panchang/CalendarSymbol';
import { ShareCardButton } from '@/components/share/ShareCardButton';

type Params = { year: string; festival: string };

function resolve(p: Params): { year: number; id: FestivalId } | null {
  const year = festivalYear(p.year);
  const id = festivalFromSlug(p.festival);
  return year && id ? { year, id } : null;
}

/** The festival's dates nearest to a year that lacks it: the year before and the year after. */
function nearestDates(id: FestivalId, year: number): CalendarDay[] {
  const before = year > FESTIVAL_YEAR_MIN ? festivalDates(id, year - 1).at(-1) : undefined;
  const after = year < FESTIVAL_YEAR_MAX ? festivalDates(id, year + 1)[0] : undefined;
  return [before, after].filter((d) => d !== undefined);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const hit = resolve(await params);
  const { locale, t, fmt } = await getI18n();
  if (!hit) return { title: t.festivals.eyebrow };
  const { year, id } = hit;
  const festival = FESTIVAL_NAMES[id][locale];
  const first = festivalDates(id, year)[0];
  const title = fmt(t.festivals.metaTitle, { festival, year });
  const lead = first ? fmt(t.festivals.metaDescription, { festival, year, date: formatDayLongL(first.iso, locale), detail: calendarDayDetail(festivalDay(first, id), locale) }) : '';
  const description = `${lead} ${FESTIVAL_ABOUT[id][locale]}`.trim().slice(0, 300);
  return { title, description, openGraph: { title, description }, alternates: languageAlternates(festivalsPath(year, id), locale) };
}

/** "20 December" */
const dayMonth = (iso: string, locale: Locale) => `${Number(iso.slice(8, 10))} ${monthLongL(Number(iso.slice(5, 7)) - 1, locale)}`;

function masam(d: CalendarDay, locale: Locale) {
  return `${d.adhika ? `${ADHIKA_LABEL[locale]} ` : ''}${LUNAR_MONTH_NAMES[locale][d.month]}`;
}

export default async function FestivalPage({ params }: { params: Promise<Params> }) {
  const hit = resolve(await params);
  if (!hit) notFound();
  const { year, id } = hit;
  const [{ locale, t, fmt }, poojas] = await Promise.all([getI18n(), getActivePoojas().catch(() => [])]);
  const f = t.festivals;
  const c = t.calendar;
  const names = PANCHANG_NAMES[locale];
  const festival = FESTIVAL_NAMES[id][locale];
  const today = todayIST();

  const dates = festivalDates(id, year);
  const shown = (dates.length > 0 ? dates : nearestDates(id, year)).map((d) => festivalDay(d, id));
  const next = shown.find((d) => d.iso >= today);
  const bookDate = next ? validBookingDate(next.iso, today) : null;
  const book = FESTIVAL_POOJAS[id].map((slug) => poojas.find((p) => p.slug === slug)).filter((p) => p !== undefined);

  const otherYears = [year - 2, year - 1, year + 1, year + 2, year + 3]
    .filter((y) => y >= FESTIVAL_YEAR_MIN && y <= FESTIVAL_YEAR_MAX)
    .map((y) => ({ y, d: festivalDates(id, y)[0] }));
  const more = festivalDays(year).flatMap((d) => d.festivals.filter((x) => x !== id).map((x) => ({ id: x, d })));
  const symbol = FESTIVAL_SYMBOL[id];

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href={localizedPath(festivalsPath(year), locale)} className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {fmt(f.allIn, { year })}
      </Link>

      <article className="card mt-4 overflow-hidden p-0">
        <Thoranam />
        <header className="px-5 pt-6 text-center sm:px-8">
          <span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full border border-gold/50 bg-orange-50 shadow-inner">
            <SymbolIcon symbol={symbol} size={52} />
          </span>
          <p className="eyebrow mt-4">{f.eyebrow}</p>
          <h1 className="mt-1 text-3xl font-bold text-balance text-vermilion sm:text-4xl">{fmt(f.title, { festival, year })}</h1>
          {dates.length === 0 && <p className="mt-3 text-sandalwood-soft">{fmt(f.notInYear, { festival, year })}</p>}
          {dates.length > 1 && <p className="mt-3 text-sandalwood-soft">{fmt(f.fallsTwice, { festival, year })}</p>}
        </header>

        <div className="space-y-4 px-5 py-6 sm:px-8">
          {shown.map((d) => {
            const n = daysBetweenISO(today, d.iso);
            return (
              <section key={d.iso} className="rounded-2xl border border-gold/50 bg-linear-to-b from-amber-50 to-white p-5 text-center">
                <p className="text-2xl font-bold text-sandalwood sm:text-3xl">{formatDayLongL(d.iso, locale)}</p>
                {n >= 0 && n <= 366 && (
                  <p className="mt-1 text-sm font-semibold text-vermilion">{n === 0 ? c.today : n === 1 ? c.tomorrow : fmt(c.inDays, { n })}</p>
                )}
                <dl className="mt-4 grid grid-cols-2 gap-3 text-left sm:grid-cols-4">
                  {[
                    [f.masam, masam(d, locale)],
                    [f.paksha, d.tithi <= 15 ? names.paksha.Shukla : names.paksha.Krishna],
                    [f.tithi, calendarTithiName(d, locale)],
                    [f.nakshatra, names.nakshatra[d.nakshatra - 1]],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-xl bg-white/80 px-3 py-2 ring-1 ring-line">
                      <dt className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</dt>
                      <dd className="font-semibold text-sandalwood">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mt-3 text-sm text-sandalwood-soft">{samvatsaraHeading(d.samvatsara, locale)}</p>
                <div className="mt-3 flex flex-wrap justify-center gap-2">
                  <ShareCardButton
                    fileName={`yagnika-${festivalSlug(id)}-${d.iso.slice(0, 4)}.png`}
                    path={localizedPath(festivalsPath(Number(d.iso.slice(0, 4)), id), locale)}
                    card={festivalShareCard({
                      id,
                      day: d,
                      locale,
                      eyebrow: f.eyebrow,
                      title: fmt(f.title, { festival, year: d.iso.slice(0, 4) }),
                      dateLabel: formatDayLongL(d.iso, locale),
                      about: FESTIVAL_ABOUT[id][locale],
                      labels: { masam: f.masam, paksha: f.paksha, tithi: f.tithi, nakshatra: f.nakshatra },
                      link: `${SHARE_SITE}${festivalsPath(Number(d.iso.slice(0, 4)), id)}`,
                    })}
                  />
                  <Link href={`/panchangam?date=${d.iso}`} className="btn-ghost btn-sm">
                    <CalendarDays className="h-4 w-4" aria-hidden /> {f.openPanchangam}
                  </Link>
                </div>
              </section>
            );
          })}

          <section aria-labelledby="about">
            <h2 id="about" className="font-heading text-lg font-bold">
              {fmt(f.about, { festival })}
            </h2>
            <p className="mt-2 leading-relaxed text-sandalwood">{FESTIVAL_ABOUT[id][locale]}</p>
          </section>

          <section aria-labelledby="book" className="rounded-2xl border border-saffron/40 bg-orange-50/70 p-5">
            <h2 id="book" className="font-heading text-lg font-bold">
              {fmt(f.bookTitle, { festival })}
            </h2>
            <p className="mt-1 text-sm text-sandalwood-soft">{f.bookText}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {book.map((p, i) => (
                <Link key={p.slug} href={`/poojas/${p.slug}${bookDate ? `?date=${bookDate}` : ''}`} className={cn(i === 0 ? 'btn-primary' : 'btn-outline', 'btn-sm')}>
                  {localized(p, 'name', locale)}
                  {i === 0 && <ArrowRight className="h-4 w-4" aria-hidden />}
                </Link>
              ))}
              <Link href="/poojas" className={cn(book.length ? 'btn-ghost' : 'btn-primary', 'btn-sm')}>
                {book.length ? f.browsePoojas : fmt(c.bookPandit, { festival })}
              </Link>
            </div>
          </section>

          <p className="hint">{f.note}</p>
        </div>
      </article>

      {otherYears.length > 0 && (
        <section aria-labelledby="other-years" className="mt-8">
          <h2 id="other-years" className="font-heading text-lg font-bold">
            {fmt(f.otherYears, { festival })}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {otherYears.map(({ y, d }) => (
              <li key={y}>
                <Link href={localizedPath(festivalsPath(y, id), locale)} className="chip">
                  <span className="font-bold">{y}</span>
                  {d && <span className="text-sandalwood-soft">· {dayMonth(d.iso, locale)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {more.length > 0 && (
        <section aria-labelledby="more" className="mt-8">
          <h2 id="more" className="font-heading text-lg font-bold">
            {fmt(f.moreIn, { year })}
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {more.map(({ id: x, d }) => (
              <li key={`${x}-${d.iso}`}>
                <Link href={localizedPath(festivalsPath(year, x), locale)} className="flex items-center gap-3 rounded-xl border border-line bg-white/80 px-3 py-2 hover:border-saffron">
                  <SymbolIcon symbol={FESTIVAL_SYMBOL[x]} size={24} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-sandalwood">{FESTIVAL_NAMES[x][locale]}</span>
                  <span className="shrink-0 text-xs text-muted">{dayMonth(d.iso, locale)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
