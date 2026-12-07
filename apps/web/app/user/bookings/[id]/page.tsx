import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import type { BookingOtp, PriestPublic, Review } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { BookingTracker } from './BookingTracker';
import { KitOrderCard } from '@/components/samagri/KitOrderCard';
import type { OrderWithItems } from '@/components/samagri/OrderParts';

export const metadata: Metadata = { title: 'Booking status' };

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], `/user/bookings/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const { data: booking } = await supabase.from('bookings').select('*, poojas(name, slug, deity)').eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!booking) notFound();
  const b = booking as BookingWithPooja;

  const [{ data: otp }, { data: priest }, { data: review }, { data: kit }] = await Promise.all([
    supabase.from('booking_otps').select('booking_id, otp, failed_attempts').eq('booking_id', id).maybeSingle(),
    b.priest_id ? supabase.from('priest_directory').select('*').eq('id', b.priest_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('reviews').select('*').eq('booking_id', id).maybeSingle(),
    supabase.from('samagri_orders').select('*, samagri_order_items(*)').eq('booking_id', id).eq('fulfilment', 'WITH_PRIEST').maybeSingle(),
  ]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <Link href="/user" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> My bookings
      </Link>
      <BookingTracker
        meId={user.id}
        initialBooking={b}
        initialOtp={(otp as BookingOtp | null) ?? null}
        initialPriest={(priest as PriestPublic | null) ?? null}
        initialReview={(review as Review | null) ?? null}
        kit={kit ? <KitOrderCard initialOrder={kit as OrderWithItems} audience="devotee" /> : null}
      />
    </div>
  );
}
