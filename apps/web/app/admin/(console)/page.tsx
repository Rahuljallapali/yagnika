import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertTriangle, ArrowRight, Ban, Boxes, CalendarClock, Clock, EyeOff, PackageX, ShieldAlert, UserCheck, UserX, Wallet } from 'lucide-react';
import { BOOKING_STATUS_META, formatDateTimeIST, formatINR, PAYMENT_STATUS_LABEL, type AdminOfferStats, type AdminStats, type Booking, type Offer } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { offerState } from '@/lib/offers';
import { SectionHeading } from '@/components/brand/Ornament';
import { Alert, StatusBadge } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { AdminPushToggle } from './AdminPushToggle';

export const metadata: Metadata = { title: 'Admin dashboard' };

const nowMs = () => Date.now();

type RecentBooking = Booking & { poojas: { name: string } | null; profiles: { full_name: string | null; email: string | null } | null };

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ denied?: string }> }) {
  const { denied } = await searchParams;
  const { supabase, profile } = await requireRole(['ADMIN'], '/admin');
  const [{ data: stats, error }, { data: recent, error: recentErr }, { data: offerRows }, { data: offerStats }, { count: upiPending }, { count: duplicates }, { count: noShows }, { count: overdue }] = await Promise.all([
    supabase.rpc('admin_dashboard_stats'),
    supabase.from('bookings').select('*, poojas(name), profiles!bookings_user_id_fkey(full_name, email)').order('created_at', { ascending: false }).limit(12),
    supabase.from('offers').select('id, is_active, starts_at, ends_at, usage_limit'),
    supabase.rpc('admin_offer_stats'),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('method', 'UPI_MANUAL').eq('status', 'CREATED'),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('surplus', true).eq('status', 'CAPTURED').eq('refunded_paise', 0),
    supabase.from('booking_issues').select('id', { count: 'exact', head: true }).eq('status', 'OPEN'),
    supabase
      .from('bookings')
      .select('id', { count: 'exact', head: true })
      .in('status', ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'])
      .lt('scheduled_end', new Date(nowMs() - 3 * 3600_000).toISOString()),
  ]);
  if (error) throw new Error(`Could not load stats: ${error.message}`);
  if (recentErr) throw new Error(`Could not load bookings: ${recentErr.message}`);
  const s = stats as AdminStats;
  const bookings = (recent ?? []) as RecentBooking[];
  const usesByOffer = new Map(((offerStats ?? []) as AdminOfferStats[]).map((x) => [x.offer_id, x]));
  const liveOffers = ((offerRows ?? []) as Pick<Offer, 'id' | 'is_active' | 'starts_at' | 'ends_at' | 'usage_limit'>[]).filter(
    (o) => offerState(o, usesByOffer.get(o.id)?.uses ?? 0, nowMs()) === 'LIVE',
  ).length;
  const givenAway = ((offerStats ?? []) as AdminOfferStats[]).reduce((n, x) => n + x.discount_total, 0);

  const money = [
    { label: 'Gross collected', value: formatINR(s.gross_collected), hint: 'All captured payments' },
    { label: 'Onboarding fees', value: formatINR(s.onboarding_revenue), hint: 'Pandit verification' },
    { label: 'Platform fees & commission', value: formatINR(s.platform_fee_revenue), hint: 'Completed bookings' },
    { label: 'Dakshina tips', value: formatINR(s.tips_total), hint: 'Passed to Pandits' },
    { label: 'Samagri sales', value: formatINR(s.samagri_sales ?? 0), hint: 'Paid deliveries + delivered kits', href: '/admin/orders?status=ALL' },
    { label: 'UPI to verify', value: String(upiPending ?? 0), hint: 'Customers paid by UPI — check and confirm', alert: (upiPending ?? 0) > 0, href: '/admin/payments/upi' },
    { label: 'Refunds due', value: formatINR(s.refunds_due), hint: 'Bookings + Samagri orders', alert: s.refunds_due > 0, href: '/admin/transactions#refunds' },
    { label: 'Offers given', value: formatINR(givenAway), hint: `${liveOffers} live offer${liveOffers === 1 ? '' : 's'} · Yagnika’s cost`, href: '/admin/offers' },
  ];
  const counts = [
    { label: 'Devotees', value: s.total_users, href: '/admin/users?role=USER' },
    { label: 'Pandits', value: s.total_priests, href: '/admin/priests?status=' },
    { label: 'Active Pandits', value: s.active_priests, href: '/admin/priests?status=APPROVED&paid=yes' },
    { label: 'Pending verifications', value: s.pending_verifications, alert: s.pending_verifications > 0, href: '/admin/priests?status=PENDING' },
    { label: 'Total bookings', value: s.total_bookings, href: '/admin/bookings?status=ALL' },
    { label: 'Open bookings', value: s.open_bookings, href: '/admin/bookings' },
    { label: 'Completed', value: s.completed_bookings, href: '/admin/bookings?status=COMPLETED' },
    { label: 'Cancelled', value: s.cancelled_bookings, href: '/admin/bookings?status=CANCELLED' },
    { label: 'Open Samagri orders', value: s.samagri_orders_open ?? 0, alert: (s.samagri_orders_open ?? 0) > 0, href: '/admin/orders' },
  ];

  // Things someone should act on, most urgent first. Zero-count cards stay visible but calm.
  const attention = [
    {
      label: 'Refunds waiting for your approval',
      value: `${formatINR(s.refunds_due)}${duplicates ? ` + ${duplicates} duplicate payment${duplicates === 1 ? '' : 's'}` : ''}`,
      href: duplicates && !s.refunds_due ? '/admin/transactions' : '/admin/transactions#refunds',
      level: s.refunds_due > 0 || (duplicates ?? 0) > 0 ? 'urgent' : 'ok',
      Icon: Wallet,
    },
    { label: 'No-show reports to review', value: String(noShows ?? 0), href: '/admin/bookings?status=NO_SHOW', level: (noShows ?? 0) > 0 ? 'urgent' : 'ok', Icon: UserX },
    { label: 'Not completed after the pooja time', value: String(overdue ?? 0), href: '/admin/bookings?status=OVERDUE', level: (overdue ?? 0) > 0 ? 'warn' : 'ok', Icon: Clock },
    {
      label: 'Urgent: no Pandit, starts within 24 h (cancelled automatically at the deadline)',
      value: String(s.urgent_unassigned),
      href: '/admin/bookings?status=NEEDS_PANDIT',
      level: s.urgent_unassigned > 0 ? 'urgent' : 'ok',
      Icon: AlertTriangle,
    },
    {
      label: 'Bookings waiting for a Pandit',
      value: String(s.unassigned_bookings),
      href: '/admin/bookings?status=NEEDS_PANDIT',
      level: s.unassigned_bookings > 0 ? 'warn' : 'ok',
      Icon: CalendarClock,
    },
    { label: 'Out of stock', value: String(s.out_of_stock_items), href: '/admin/stock?filter=out', level: s.out_of_stock_items > 0 ? 'urgent' : 'ok', Icon: PackageX },
    { label: 'Low stock', value: String(s.low_stock_items), href: '/admin/stock?filter=low', level: s.low_stock_items > 0 ? 'warn' : 'ok', Icon: Boxes },
    { label: 'Payouts due to Pandits', value: formatINR(s.payouts_due), href: '/admin/payouts', level: s.payouts_due > 0 ? 'warn' : 'ok', Icon: Wallet },
    {
      label: 'Pending verifications',
      value: String(s.pending_verifications),
      href: '/admin/priests?status=PENDING',
      level: s.pending_verifications > 0 ? 'warn' : 'ok',
      Icon: UserCheck,
    },
    { label: 'Suspended Pandits', value: String(s.suspended_priests), href: '/admin/priests?status=SUSPENDED', level: 'info', Icon: ShieldAlert },
    { label: 'Blocked users', value: String(s.blocked_users), href: '/admin/users?blocked=yes', level: 'info', Icon: Ban },
    { label: 'Hidden reviews', value: String(s.hidden_reviews), href: '/admin/reviews?hidden=yes', level: 'info', Icon: EyeOff },
  ] as const;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionHeading as="h1" eyebrow="Admin" title="Dashboard" />
        <div className="flex flex-wrap items-start gap-2">
          <AdminPushToggle />
          <Link href="/admin/reports" className="btn-outline btn-sm">
            Reports <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link href="/admin/pandits-report" className="btn-ghost btn-sm">
            Pandit report
          </Link>
        </div>
      </div>

      {denied && profile.admin_access !== 'FULL' && (
        <Alert tone="warning" className="mt-4">
          That page is for full admins (money, prices and settings). Ask a full admin if you need it.
        </Alert>
      )}

      <section aria-labelledby="att-h" className="mt-6">
        <h2 id="att-h" className="text-sm font-bold tracking-widest text-gold-deep uppercase">
          Needs attention
        </h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {attention.map((a) => (
            <li key={a.label}>
              <Link
                href={a.href}
                className={cn(
                  'card flex h-full items-center gap-3 px-4 py-3 transition hover:border-saffron',
                  a.level === 'urgent' && 'border-danger/50 bg-red-50/80',
                  a.level === 'warn' && 'border-marigold/50 bg-amber-50/70',
                )}
              >
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-full',
                    a.level === 'urgent' ? 'bg-danger text-white' : a.level === 'warn' ? 'bg-marigold text-white' : 'bg-sand text-gold-deep',
                  )}
                >
                  <a.Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-muted">{a.label}</span>
                  <span className={cn('block font-heading text-xl font-bold', a.level === 'urgent' ? 'text-danger' : 'text-sandalwood')}>{a.value}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="rev-h" className="mt-8">
        <h2 id="rev-h" className="text-sm font-bold tracking-widest text-gold-deep uppercase">
          Revenue
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
          {money.map((m) => {
            const body = (
              <>
                <dt className="text-xs font-semibold text-muted">{m.label}</dt>
                <dd className={`mt-1 font-heading text-xl font-bold ${m.alert ? 'text-danger' : 'text-sandalwood'}`}>{m.value}</dd>
                <dd className="text-[11px] text-muted">{m.hint}</dd>
              </>
            );
            return m.href ? (
              <Link key={m.label} href={m.href} className="card px-4 py-3 hover:border-saffron">
                {body}
              </Link>
            ) : (
              <div key={m.label} className="card px-4 py-3">
                {body}
              </div>
            );
          })}
        </dl>
      </section>

      <section aria-labelledby="cnt-h" className="mt-8">
        <h2 id="cnt-h" className="text-sm font-bold tracking-widest text-gold-deep uppercase">
          Activity
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {counts.map((c) => {
            const body = (
              <>
                <dt className="text-xs font-semibold text-muted">{c.label}</dt>
                <dd className={`mt-1 font-heading text-2xl font-bold ${c.alert ? 'text-saffron-dark' : 'text-sandalwood'}`}>{c.value}</dd>
              </>
            );
            return c.href ? (
              <Link key={c.label} href={c.href} className="card px-4 py-3 hover:border-saffron">
                {body}
              </Link>
            ) : (
              <div key={c.label} className="card px-4 py-3">
                {body}
              </div>
            );
          })}
        </dl>
      </section>

      <section aria-labelledby="recent-h" className="mt-10">
        <div className="flex items-center justify-between">
          <h2 id="recent-h" className="text-xl font-bold">
            Recent bookings
          </h2>
          <Link href="/admin/bookings?status=ALL" className="btn-ghost btn-sm">
            All bookings <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Devotee</th>
                <th className="px-4 py-3">Scheduled</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
                <th className="px-4 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {bookings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    No bookings yet.
                  </td>
                </tr>
              )}
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-sand/30">
                  <td className="px-4 py-3">
                    <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                      {b.poojas?.name}
                    </Link>
                    <span className="block text-xs text-muted">
                      {b.booking_code} · {b.locality}, {b.city}
                    </span>
                  </td>
                  <td className="px-4 py-3">{b.profiles?.full_name ?? b.profiles?.email ?? '—'}</td>
                  <td className="px-4 py-3 whitespace-nowrap">{formatDateTimeIST(b.scheduled_start)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge tone={BOOKING_STATUS_META[b.status].tone}>{BOOKING_STATUS_META[b.status].label}</StatusBadge>
                  </td>
                  <td className="px-4 py-3 text-right font-semibold">{formatINR(b.total_amount)}</td>
                  <td className="px-4 py-3 text-xs">{PAYMENT_STATUS_LABEL[b.payment_status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
