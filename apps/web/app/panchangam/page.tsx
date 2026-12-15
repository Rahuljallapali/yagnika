import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpenText, Sparkles } from 'lucide-react';
import { localized } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { defaultLocation } from '@/lib/location';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { TeluguCalendar } from '@/components/panchang/TeluguCalendar';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.calendar, description: t.meta.calendarDescription };
}

export default async function PanchangamPage() {
  const { locale, t } = await getI18n();
  const [loc, poojas] = await Promise.all([
    // The Telugu calendar defaults to Hyderabad when the visitor's location is unknown.
    defaultLocation('Hyderabad'),
    getActivePoojas().catch(() => []),
  ]);
  const initial = loc.label === 'Hyderabad' && loc.lat === 28.6139 ? { lat: 17.385, lng: 78.4867, label: 'Hyderabad' } : loc;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.calendar.eyebrow} title={t.calendar.title} subtitle={t.calendar.subtitle} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/panchangam/jathakam" className="btn-outline btn-sm">
          <Sparkles className="h-4 w-4" aria-hidden /> {t.nav.jathakam}
        </Link>
        <Link href="/stotras" className="btn-outline btn-sm">
          <BookOpenText className="h-4 w-4" aria-hidden /> {t.nav.stotras}
        </Link>
      </div>
      <div className="mt-8">
        <TeluguCalendar initialLocation={initial} poojas={poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }))} />
      </div>
    </div>
  );
}
