import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, ChevronRight, Package } from 'lucide-react';
import { formatINR, isActiveBooking, localized, todayIST, type FamilyDate, type SamagriOrder, type Translations } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { formatDateTimeL } from '@/lib/i18n/format';
import { requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import { defaultLocation } from '@/lib/location';
import { SectionHeading } from '@/components/brand/Ornament';
import { PanchangWidget } from '@/components/panchang/PanchangWidget';
import { BookingListItem, type BookingWithPooja } from '@/components/booking/BookingListItem';
import { EmptyState } from '@/components/ui/Feedback';
import { LiveBookingsRefresher } from '@/components/booking/LiveBookingsRefresher';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';
import { FamilyDatesCard } from '@/components/family/FamilyDatesCard';
import { PushPrompt } from '@/components/notify/PushPrompt';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.myBookings };
}

export default async function UserDashboard() {
  const { supabase, user, profile } = await requireRole(['USER', 'ADMIN'], '/user');
  const { locale, t, fmt } = await getI18n();
  const [{ data, error }, poojas, loc, { data: orderRows }, family] = await Promise.all([
    supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`).eq('user_id', user.id).order('scheduled_start', { ascending: false }).limit(100),
    getActivePoojas(),
    defaultLocation(t.panchang.newDelhi),
    supabase
      .from('samagri_orders')
      .select('*, poojas(name, translations)')
      .eq('user_id', user.id)
      .eq('fulfilment', 'DELIVERY')
      .in('status', ['PENDING_PAYMENT', 'PLACED', 'PACKED', 'OUT_FOR_DELIVERY'])
      .order('created_at', { ascending: false })
      .limit(5),
    // Missing until the family_dates migration has run — the card is then simply left out.
    supabase.from('family_dates').select('id, name, kind, lunar_month, tithi').eq('user_id', user.id).limit(50),
  ]);
  const openOrders = (orderRows ?? []) as (SamagriOrder & { poojas: { name: string; translations?: Translations | null } | null })[];
  if (error) throw new Error(`Could not load your bookings: ${error.message}`);
  const bookings = (data ?? []) as BookingWithPooja[];
  const active = bookings.filter((b) => isActiveBooking(b.status)).sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  const past = bookings.filter((b) => !isActiveBooking(b.status));
  const firstName = profile.full_name?.split(' ')[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <LiveBookingsRefresher filter={`user_id=eq.${user.id}`} />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading as="h1" eyebrow={t.dashboard.eyebrow} title={firstName ? fmt(t.dashboard.namasteName, { name: firstName }) : t.dashboard.namaste} subtitle={t.dashboard.subtitle} />
        <Link href="/poojas" className="btn-primary">
          {t.dashboard.bookPooja} <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      <div className="mt-6 empty:hidden">
        <PushPrompt />
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_400px]">
        <div className="space-y-10">
          <section aria-labelledby="active-h">
            <h2 id="active-h" className="text-xl font-bold">
              {t.dashboard.active}
            </h2>
            {active.length === 0 ? (
              <div className="mt-4">
                <EmptyState
                  title={t.dashboard.noUpcomingTitle}
                  action={
                    <Link href="/poojas" className="btn-primary">
                      {t.dashboard.explore}
                    </Link>
                  }
                >
                  {t.dashboard.noUpcomingText}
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="past-h" className="text-xl font-bold">
                  {t.dashboard.past}
                </h2>
                <Link href="/user/history" className="btn-ghost btn-sm">
                  {t.history.seeAll} <ArrowRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
              <ul className="mt-4 space-y-3">
                {past.slice(0, 5).map((b) => (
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
                <Package className="h-4 w-4 text-saffron" aria-hidden /> {t.orders.dashboardTitle}
              </h2>
              <Link href="/user/orders" className="text-xs font-semibold text-saffron hover:underline">
                {t.orders.dashboardAll}
              </Link>
            </div>
            {openOrders.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t.orders.dashboardEmpty}</p>
            ) : (
              <ul className="mt-2 divide-y divide-dashed divide-line">
                {openOrders.map((o) => (
                  <li key={o.id}>
                    <Link href={`/user/orders/${o.id}`} className="group flex items-center gap-2 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-sandalwood group-hover:text-vermilion">
                          {o.poojas ? localized(o.poojas, 'name', locale) : t.orders.samagriOrder} · {formatINR(o.total_amount)}
                        </span>
                        <span className="block text-xs text-muted">
                          {o.order_code} · {formatDateTimeL(o.created_at, locale)}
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
          {!family.error && <FamilyDatesCard rows={(family.data ?? []) as Pick<FamilyDate, 'id' | 'name' | 'kind' | 'lunar_month' | 'tithi'>[]} locale={locale} F={t.family} />}
          <PanchangWidget compact isoDate={todayIST()} initialLocation={loc} poojas={poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }))} />
        </div>
      </div>
    </div>
  );
}
