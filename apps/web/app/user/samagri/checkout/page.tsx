import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { cartFromPooja, localized, type Address } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { requireRole } from '@/lib/auth';
import { getPlatformSettings, getPoojaBySlug, getPoojaSamagri, getPublicOffers, getSamagriCatalog } from '@/lib/data';
import { offersFor } from '@/lib/offers';
import { SectionHeading } from '@/components/brand/Ornament';
import { soldOutLines } from '@/lib/samagri';
import { BlockedNotice } from '@/components/account/BlockedNotice';
import { CheckoutClient } from './CheckoutClient';

const nowMs = () => Date.now();

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.checkout };
}

export default async function SamagriCheckoutPage({ searchParams }: { searchParams: Promise<{ pooja?: string }> }) {
  const sp = await searchParams;
  const slug = sp.pooja ?? '';
  const { supabase, user, profile } = await requireRole(['USER', 'ADMIN'], `/user/samagri/checkout${slug ? `?pooja=${encodeURIComponent(slug)}` : ''}`);
  const { locale, t, fmt } = await getI18n();
  const pooja = slug ? await getPoojaBySlug(slug) : null;
  if (!pooja) redirect('/poojas');
  if (profile.is_blocked) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <BlockedNotice reason={profile.blocked_reason} />
      </div>
    );
  }

  const [rows, catalog, settings, { data: addresses, error }, allOffers] = await Promise.all([
    getPoojaSamagri(pooja.id),
    getSamagriCatalog(),
    getPlatformSettings(),
    supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
    getPublicOffers(),
  ]);
  if (error) throw new Error(`Could not load your addresses: ${error.message}`);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href={`/poojas/${pooja.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {localized(pooja, 'name', locale)}
      </Link>
      <SectionHeading as="h1" eyebrow={t.checkout.eyebrow} title={fmt(t.checkout.title, { name: localized(pooja, 'name', locale) })} className="mt-3" />
      <CheckoutClient
        userId={user.id}
        pooja={{ id: pooja.id, slug: pooja.slug, name: localized(pooja, 'name', locale) }}
        defaultCart={cartFromPooja(rows, locale)}
        soldOut={soldOutLines(rows, locale)}
        catalog={catalog}
        settings={{ delivery_fee: settings.delivery_fee, free_delivery_min: settings.free_delivery_min }}
        addresses={(addresses ?? []) as Address[]}
        defaults={{ name: profile.full_name ?? '', phone: profile.phone ?? '' }}
        offers={offersFor(allOffers, 'SAMAGRI', pooja.id, nowMs())}
      />
    </div>
  );
}
