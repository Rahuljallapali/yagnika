import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, Clock, Flame, Tag } from 'lucide-react';
import { cartFromPooja, formatDuration, groupSamagri } from '@yagnika/shared';
import { getPlatformSettings, getPoojaBySlug, getPoojaSamagri, getSamagriCatalog } from '@/lib/data';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { PoojaDetailClient } from './PoojaDetailClient';

type Params = { slug: string };

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const pooja = await getPoojaBySlug(slug);
  if (!pooja) return { title: 'Pooja not found' };
  return {
    title: pooja.name,
    description: pooja.short_description,
    openGraph: { title: pooja.name, description: pooja.short_description },
  };
}

export default async function PoojaDetailPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const pooja = await getPoojaBySlug(slug);
  if (!pooja) notFound();
  const [rows, settings, catalog] = await Promise.all([getPoojaSamagri(pooja.id), getPlatformSettings(), getSamagriCatalog()]);
  const groups = groupSamagri(rows);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/poojas" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> All poojas
      </Link>

      <PoojaDetailClient
        pooja={{
          id: pooja.id,
          slug: pooja.slug,
          name: pooja.name,
          name_sanskrit: pooja.name_sanskrit,
          deity: pooja.deity,
          duration_minutes: pooja.duration_minutes,
          base_dakshina: pooja.base_dakshina,
        }}
        groups={groups}
        defaultCart={cartFromPooja(rows)}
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
          <PoojaArt deity={pooja.deity} slug={pooja.slug} className="h-56 sm:h-72" />
          <div className="px-4 pt-5 pb-4 sm:px-6">
            {pooja.pooja_categories && (
              <Link href={`/poojas?category=${pooja.pooja_categories.slug}`} className="eyebrow hover:text-saffron">
                {pooja.pooja_categories.name}
              </Link>
            )}
            <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{pooja.name}</h1>
            {pooja.name_sanskrit && <p className="mt-1 font-deva text-xl text-vermilion">{pooja.name_sanskrit}</p>}
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-sandalwood-soft">
              <span className="inline-flex items-center gap-1.5">
                <Flame className="h-4 w-4 text-saffron" aria-hidden /> {pooja.deity}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-saffron" aria-hidden /> {formatDuration(pooja.duration_minutes)}
              </span>
            </div>
            {pooja.occasions.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-2" aria-label="Occasions">
                {pooja.occasions.map((o) => (
                  <li key={o}>
                    <Link href={`/poojas?occasion=${encodeURIComponent(o)}`} className="chip text-xs">
                      <Tag className="h-3 w-3" aria-hidden /> {o}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <section className="mt-8" aria-labelledby="about">
          <h2 id="about" className="text-xl font-bold">
            The ritual
          </h2>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink/90">{pooja.description}</p>
          {pooja.significance && (
            <blockquote className="mt-5 rounded-2xl border-l-4 border-gold bg-sand/60 px-5 py-4 font-display text-lg text-sandalwood italic">
              {pooja.significance}
            </blockquote>
          )}
        </section>
      </PoojaDetailClient>
    </div>
  );
}
