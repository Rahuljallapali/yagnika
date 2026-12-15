import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { STOTRA_CATEGORY_LABELS, stotraMeaning, stotraTitle } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { getStotraBySlug } from '@/lib/stotras';
import { StotraReader } from '@/components/stotras/StotraReader';

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const [{ locale, t }, stotra] = await Promise.all([getI18n(), getStotraBySlug(slug)]);
  if (!stotra) return { title: t.meta.stotras };
  const title = stotraTitle(stotra, locale);
  const description = stotraMeaning(stotra, locale)?.slice(0, 160) ?? t.meta.stotrasDescription;
  return { title, description, openGraph: { title, description } };
}

export default async function StotraPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const [{ locale, t }, stotra] = await Promise.all([getI18n(), getStotraBySlug(slug)]);
  if (!stotra) notFound();
  const title = stotraTitle(stotra, locale);
  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/stotras" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {t.stotras.back}
      </Link>
      <header className="mt-4 text-center">
        <p className="eyebrow">
          {STOTRA_CATEGORY_LABELS[stotra.category][locale]}
          {stotra.deity ? ` · ${stotra.deity}` : ''}
        </p>
        <h1 className="mt-1 text-3xl font-bold text-balance sm:text-4xl">{title}</h1>
        {title !== stotra.title && <p className="mt-1 text-sandalwood-soft">{stotra.title}</p>}
      </header>
      <div className="mt-6">
        <StotraReader stotra={stotra} />
      </div>
    </div>
  );
}
