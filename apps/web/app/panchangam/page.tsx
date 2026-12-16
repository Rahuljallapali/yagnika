import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpenText, CalendarCheck, HeartHandshake, Sparkles, Users } from 'lucide-react';
import { localized } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { defaultLocation } from '@/lib/location';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { TeluguCalendar } from '@/components/panchang/TeluguCalendar';
import { YearPanchangam } from '@/components/panchang/YearPanchangam';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.calendar, description: t.meta.calendarDescription };
}

export default async function PanchangamPage({ searchParams }: { searchParams: Promise<{ date?: string | string[] }> }) {
  const raw = (await searchParams).date;
  const date = typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw)) ? raw : undefined;
  const { locale, t } = await getI18n();
  const [loc, poojas] = await Promise.all([
    // The Telugu calendar defaults to Hyderabad when the visitor's location is unknown.
    defaultLocation('Hyderabad'),
    getActivePoojas().catch(() => []),
  ]);
  const poojaLinks = poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }));
  const initial = loc.label === 'Hyderabad' && loc.lat === 28.6139 ? { lat: 17.385, lng: 78.4867, label: 'Hyderabad' } : loc;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.calendar.eyebrow} title={t.calendar.title} subtitle={t.calendar.subtitle} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/panchangam/muhurat" className="btn-outline btn-sm">
          <CalendarCheck className="h-4 w-4" aria-hidden /> {t.muhuratFinder.openLink}
        </Link>
        <Link href="/panchangam/matching" className="btn-outline btn-sm">
          <HeartHandshake className="h-4 w-4" aria-hidden /> {t.matching.openLink}
        </Link>
        <Link href="/user/family" className="btn-outline btn-sm">
          <Users className="h-4 w-4" aria-hidden /> {t.family.openLink}
        </Link>
        <Link href="/panchangam/jathakam" className="btn-outline btn-sm">
          <Sparkles className="h-4 w-4" aria-hidden /> {t.nav.jathakam}
        </Link>
        <Link href="/stotras" className="btn-outline btn-sm">
          <BookOpenText className="h-4 w-4" aria-hidden /> {t.nav.stotras}
        </Link>
      </div>
      <div className="mt-8">
        <TeluguCalendar key={date ?? 'today'} initialDate={date} initialLocation={initial} poojas={poojaLinks} />
      </div>
      <div id="year" className="mt-14 scroll-mt-24">
        <YearPanchangam
          poojas={poojaLinks}
          lat={initial.lat}
          lng={initial.lng}
          initialYear={date ? Number(date.slice(0, 4)) : undefined}
          initialMonth={date ? Number(date.slice(5, 7)) - 1 : undefined}
        />
      </div>
    </div>
  );
}
