import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Package } from 'lucide-react';
import { formatDateTimeIST, formatINR, isActiveBooking, todayIST, type SamagriOrder } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { defaultLocation } from '@/lib/location';
import { SectionHeading } from '@/components/brand/Ornament';
import { PanchangWidget } from '@/components/panchang/PanchangWidget';
import { BookingListItem, type BookingWithPooja } from '@/components/booking/BookingListItem';
import { EmptyState } from '@/components/ui/Feedback';
import { LiveBookingsRefresher } from '@/components/booking/LiveBookingsRefresher';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';

export const metadata: Metadata = { title: 'My bookings' };

export default async function UserDashboard() {
  const { supabase, user, profile } = await requireRole(['USER', 'ADMIN'], '/user');
  const [{ data, error }, poojas, loc, { data: orderRows }] = await Promise.all([
    supabase.from('bookings').select('*, poojas(name, slug, deity)').eq('user_id', user.id).order('scheduled_start', { ascending: false }).limit(100),
    getActivePoojas(),
    defaultLocation(),
    supabase
      .from('samagri_orders')
      .select('*, poojas(name)')
      .eq('user_id', user.id)
      .eq('fulfilment', 'DELIVERY')
      .in('status', ['PENDING_PAYMENT', 'PLACED', 'PACKED', 'OUT_FOR_DELIVERY'])
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  const openOrders = (orderRows ?? []) as (SamagriOrder & { poojas: { name: string } | null })[];
  if (error) throw new Error(`Could not load your bookings: ${error.message}`);
  const bookings = (data ?? []) as BookingWithPooja[];
  const active = bookings.filter((b) => isActiveBooking(b.status)).sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  const past = bookings.filter((b) => !isActiveBooking(b.status));
  const firstName = profile.full_name?.split(' ')[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <LiveBookingsRefresher filter={`user_id=eq.${user.id}`} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading as="h1" eyebrow="Devotee" title={firstName ? `Namaste, ${firstName}` : 'Namaste'} subtitle="Your poojas, live status and today’s Panchang." />
        <Link href="/poojas" className="btn-primary">
          Book a pooja <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-10">
          <section aria-labelledby="active-h">
            <h2 id="active-h" className="text-xl font-bold">
              Active bookings
            </h2>
            {active.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title="No upcoming poojas"
                  action={
                    <Link href="/poojas" className="btn-primary">
                      Explore poojas
                    </Link>
                  }
                >
                  When you book a pooja, you can follow your Pandit here in real time.
                </EmptyState>
              </div>
            ) : (
              <ul className="mt-4 space-y-3">
                {active.map((b) => (
                  <BookingListItem key={b.id} booking={b} href={`/user/bookings/${b.id}`} />
                ))}
              </ul>
            )}
          </section>

          {past.length > 0 && (
            <section aria-labelledby="past-h">
              <h2 id="past-h" className="text-xl font-bold">
                Past bookings
              </h2>
              <ul className="mt-4 space-y-3">
                {past.map((b) => (
                  <BookingListItem key={b.id} booking={b} href={`/user/bookings/${b.id}`} />
                ))}
              </ul>
            </section>
          )}
        </div>
        <div className="space-y-6">
          <section aria-labelledby="orders-h" className="card px-5 py-5">
            <div className="flex items-center justify-between gap-2">
              <h2 id="orders-h" className="flex items-center gap-2 text-base font-bold">
                <Package className="h-4 w-4 text-saffron" aria-hidden /> My Samagri orders
              </h2>
              <Link href="/user/orders" className="text-xs font-semibold text-saffron hover:underline">
                All orders
              </Link>
            </div>
            {openOrders.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No open orders. Buy a pooja’s Samagri for home delivery from any pooja page.</p>
            ) : (
              <ul className="mt-2 divide-y divide-dashed divide-line">
                {openOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/user/orders/${o.id}`} className="group flex items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-sandalwood group-hover:text-vermilion">
                          {o.poojas?.name ?? 'Samagri'} · {formatINR(o.total_amount)}
                        </span>
                        <span className="block text-xs text-muted">
                          {o.order_code} · {formatDateTimeIST(o.created_at)}
                        </span>
                      </span>
                      <OrderStatusBadge status={o.status} />
                      <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <PanchangWidget compact isoDate={todayIST()} initialLocation={loc} poojas={poojas.map((p) => ({ slug: p.slug, name: p.name }))} />
        </div>
      </div>
    </div>
  );
}
