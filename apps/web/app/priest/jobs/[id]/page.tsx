import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { groupSamagri } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { requireActivePriest } from '@/lib/auth';
import { getPoojaSamagri } from '@/lib/data';
import { ORDER_ITEMS_EMBED, POOJA_REF_EMBED } from '@/lib/samagri';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { JobDetail } from './JobDetail';
import { KitOrderCard } from '@/components/samagri/KitOrderCard';
import type { OrderWithItems } from '@/components/samagri/OrderParts';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.job };
}

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireActivePriest(`/priest/jobs/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`).eq('id', id).eq('priest_id', user.id).maybeSingle();
  if (!data) notFound();
  // Offers are Yagnika's cost and the Pandit's Dakshina is never reduced, so the Pandit view leaves
  // the devotee's discount out entirely.
  const booking = { ...(data as BookingWithPooja), discount_amount: 0, coupon_code: null, offer_id: null };
  const [rows, { data: kit }] = await Promise.all([
    getPoojaSamagri(booking.pooja_id),
    // RLS shows the kit to the assigned Pandit once the booking is accepted.
    supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}`).eq('booking_id', id).eq('fulfilment', 'WITH_PRIEST').maybeSingle(),
  ]);
  const { locale, t } = await getI18n();
  const groups = groupSamagri(rows, locale);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/priest/jobs" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {t.priest.backJobs}
      </Link>
      <JobDetail
        meId={user.id}
        initialBooking={booking}
        samagriGroups={groups}
        kit={kit ? <KitOrderCard initialOrder={kit as OrderWithItems} audience="priest" /> : null}
      />
    </div>
  );
}
