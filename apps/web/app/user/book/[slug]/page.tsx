import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { cartFromPooja, localized, validBookingDate, type Address } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { requireRole } from '@/lib/auth';
import { getPlatformSettings, getPoojaBySlug, getPoojaSamagri, getPublicOffers, getSamagriCatalog } from '@/lib/data';
import { offersFor } from '@/lib/offers';
import { soldOutLines } from '@/lib/samagri';
import { BlockedNotice } from '@/components/account/BlockedNotice';
import { BookingWizard } from './BookingWizard';

const nowMs = () => Date.now();

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.bookPooja };
}

export default async function BookPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ samagri?: string; date?: string; priest?: string }> }) {
  const { slug } = await params;
  const sp = await searchParams;
  const initialDate = validBookingDate(sp.date);
  const preferredPriestId = sp.priest && UUID_RE.test(sp.priest) ? sp.priest : undefined;
  const query = new URLSearchParams({ ...(sp.samagri ? { samagri: sp.samagri } : {}), ...(initialDate ? { date: initialDate } : {}), ...(preferredPriestId ? { priest: preferredPriestId } : {}) }).toString();
  // keep the chosen samagri option, festival date and Pandit through sign-in
  const { supabase, user, profile } = await requireRole(['USER', 'ADMIN'], `/user/book/${slug}${query ? `?${query}` : ''}`);
  const { locale } = await getI18n();
  const pooja = await getPoojaBySlug(slug);
  if (!pooja) notFound();
  if (profile.is_blocked) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
        <BlockedNotice reason={profile.blocked_reason} />
      </div>
    );
  }
  const [settings, rows, catalog, { data: addresses, error }, allOffers] = await Promise.all([
    getPlatformSettings(),
    getPoojaSamagri(pooja.id),
    getSamagriCatalog(),
    supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
    getPublicOffers(),
  ]);
  if (error) throw new Error(`Could not load your addresses: ${error.message}`);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href={`/poojas/${pooja.slug}`} className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {localized(pooja, 'name', locale)}
      </Link>
      <BookingWizard
        userId={user.id}
        pooja={{
          id: pooja.id,
          slug: pooja.slug,
          name: localized(pooja, 'name', locale),
          name_sanskrit: pooja.name_sanskrit,
          deity: pooja.deity,
          duration_minutes: pooja.duration_minutes,
          duration_max_minutes: pooja.duration_max_minutes,
          base_dakshina: pooja.base_dakshina,
          price_varies: pooja.price_varies,
          image_url: pooja.image_url,
        }}
        defaultCart={cartFromPooja(rows, locale)}
        soldOut={soldOutLines(rows, locale)}
        offers={offersFor(allOffers, 'BOOKING', pooja.id, nowMs())}
        catalog={catalog}
        settings={{ platform_fee: settings.platform_fee, commission_percent: settings.commission_percent }}
        addresses={(addresses ?? []) as Address[]}
        defaults={{ name: profile.full_name ?? '', phone: profile.phone ?? '' }}
        initialSamagri={sp.samagri === 'KIT' && catalog.length > 0 ? 'KIT' : 'SELF'}
        initialDate={initialDate ?? undefined}
        preferredPriestId={preferredPriestId}
      />
    </div>
  );
}
