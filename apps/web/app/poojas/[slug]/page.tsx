import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, Clock, Flame, Tag } from 'lucide-react';
import { cartFromPooja, groupSamagri, localized } from '@yagnika/shared';
import { getPlatformSettings, getPoojaBySlug, getPoojaSamagri, getSamagriCatalog } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDurationL } from '@/lib/i18n/format';
import { checklistInfo, soldOutLines } from '@/lib/samagri';
import { DeityCredit, PoojaImage } from '@/components/media/PoojaImage';
import { PoojaDetailClient } from './PoojaDetailClient';

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const [{ locale, t }, pooja] = await Promise.all([getI18n(), getPoojaBySlug(slug)]);
  if (!pooja) return { title: t.meta.notFound };
  const name = localized(pooja, 'name', locale);
  const description = localized(pooja, 'short_description', locale);
  return { title: name, description, openGraph: { title: name, description } };
}

export default async function PoojaDetailPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const [{ locale, t }, pooja] = await Promise.all([getI18n(), getPoojaBySlug(slug)]);
  if (!pooja) notFound();
  const [rows, settings, catalog] = await Promise.all([getPoojaSamagri(pooja.id), getPlatformSettings(), getSamagriCatalog()]);
  const groups = groupSamagri(rows, locale);

  const name = localized(pooja, 'name', locale);
  const deity = localized(pooja, 'deity', locale);
  const description = localized(pooja, 'description', locale);
  const significance = localized(pooja, 'significance', locale);
  const occasionLabels = localized(pooja, 'occasions', locale);
  const occasions = pooja.occasions.map((value, i) => ({
    value,
    label: Array.isArray(occasionLabels) && occasionLabels.length === pooja.occasions.length ? occasionLabels[i] : value,
  }));

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/poojas" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {t.pooja.allPoojas}
      </Link>

      <PoojaDetailClient
        pooja={{
          id: pooja.id,
          slug: pooja.slug,
          name,
          name_sanskrit: pooja.name_sanskrit,
          deity,
          duration_minutes: pooja.duration_minutes,
          base_dakshina: pooja.base_dakshina,
        }}
        groups={groups}
        itemInfo={checklistInfo(rows)}
        defaultCart={cartFromPooja(rows, locale)}
        soldOut={soldOutLines(rows, locale)}
        catalog={catalog}
        settings={{
          platform_fee: settings.platform_fee,
          advance_percent: settings.advance_percent,
          min_advance: settings.min_advance,
          delivery_fee: settings.delivery_fee,
          free_delivery_min: settings.free_delivery_min,
        }}
      >
        <div className="card-arch overflow-hidden p-2">
          <PoojaImage
            pooja={{ ...pooja, categorySlug: pooja.pooja_categories?.slug }}
            alt={name}
            ratio="fill"
            eager
            className="aspect-[4/3] w-full object-[50%_30%] sm:aspect-[16/10]"
          />
          <DeityCredit pooja={pooja} template={t.media.imageCredit} className="px-3 pt-1.5 text-right" />
          <div className="px-4 pt-5 pb-4 sm:px-6">
            {pooja.pooja_categories && (
              <Link href={`/poojas?category=${pooja.pooja_categories.slug}`} className="eyebrow hover:text-saffron">
                {localized(pooja.pooja_categories, 'name', locale)}
              </Link>
            )}
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{name}</h1>
            {pooja.name_sanskrit && pooja.name_sanskrit !== name && <p className="mt-1 font-deva text-xl text-vermilion">{pooja.name_sanskrit}</p>}
            {locale !== 'en' && name !== pooja.name && (
              <p lang="en" className="text-sm text-muted">
                {pooja.name}
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-sandalwood-soft">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-saffron" aria-hidden /> {deity}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-saffron" aria-hidden /> {formatDurationL(pooja.duration_minutes, locale)}
              </span>
            </div>
            {occasions.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label={t.pooja.occasions}>
                {occasions.map((o) => (
                  <li key={o.value}>
                    <Link href={`/poojas?occasion=${encodeURIComponent(o.value)}`} className="chip text-xs">
                      <Tag className="h-3 w-3" aria-hidden /> {o.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <section className="mt-8" aria-labelledby="about">
          <h2 id="about" className="text-xl font-bold">
            {t.pooja.ritual}
          </h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/90">{description}</p>
          {significance && (
            <blockquote className="mt-5 rounded-2xl border-l-4 border-gold bg-sand/60 px-5 py-4 font-display text-lg text-sandalwood italic">
              {significance}
            </blockquote>
          )}
        </section>
      </PoojaDetailClient>
    </div>
  );
}
