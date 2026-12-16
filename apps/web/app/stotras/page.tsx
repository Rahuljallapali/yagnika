import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarDays, CircleDot, Sparkles } from 'lucide-react';
import { getI18n } from '@/lib/i18n/server';
import { getStotraList } from '@/lib/stotras';
import { SectionHeading } from '@/components/brand/Ornament';
import { StotraLibrary } from '@/components/stotras/StotraLibrary';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.stotras, description: t.meta.stotrasDescription };
}

export default async function StotrasPage() {
  const [{ t }, items] = await Promise.all([getI18n(), getStotraList()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.stotras.eyebrow} title={t.stotras.title} subtitle={t.stotras.subtitle} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Link href="/japa" className="btn-primary btn-sm">
          <CircleDot className="h-4 w-4" aria-hidden /> {t.japa.title}
        </Link>
        <Link href="/panchangam" className="btn-outline btn-sm">
          <CalendarDays className="h-4 w-4" aria-hidden /> {t.nav.panchangam}
        </Link>
        <Link href="/panchangam/jathakam" className="btn-outline btn-sm">
          <Sparkles className="h-4 w-4" aria-hidden /> {t.nav.jathakam}
        </Link>
      </div>
      <div className="mt-8">
        <StotraLibrary items={items} />
      </div>
    </div>
  );
}
