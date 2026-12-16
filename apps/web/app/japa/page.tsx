import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOpenText } from 'lucide-react';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { JapaCounter } from '@/components/japa/JapaCounter';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.japa.title, description: t.japa.metaDescription, openGraph: { title: t.japa.title, description: t.japa.metaDescription } };
}

export default async function JapaPage() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.japa.eyebrow} title={t.japa.title} subtitle={t.japa.subtitle} />
      <div className="mt-4">
        <Link href="/stotras" className="btn-outline btn-sm">
          <BookOpenText className="h-4 w-4" aria-hidden /> {t.nav.stotras}
        </Link>
      </div>
      <div className="mt-8">
        <JapaCounter />
      </div>
    </div>
  );
}
