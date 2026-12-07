import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BOOKING_STATUS_META, formatDateTimeIST, formatINR, PAYMENT_STATUS_LABEL, type AdminStats, type Booking } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { StatusBadge } from '@/components/ui/Feedback';

export const metadata: Metadata = { title: 'Admin dashboard' };

type RecentBooking = Booking & { poojas: { name: string } | null; profiles: { full_name: string | null; email: string | null } | null };

export default async function AdminDashboard() {
  const { supabase } = await requireRole(['ADMIN'], '/admin');
  const [{ data: stats, error }, { data: recent, error: recentErr }] = await Promise.all([
    supabase.rpc('admin_dashboard_stats'),
    supabase.from('bookings').select('*, poojas(name), profiles!bookings_user_id_fkey(full_name, email)').order('created_at', { ascending: false }).limit(12),
  ]);
  if (error) throw new Error(`Could not load stats: ${error.message}`);
  if (recentErr) throw new Error(`Could not load bookings: ${recentErr.message}`);
  const s = stats as AdminStats;
  const bookings = (recent ?? []) as RecentBooking[];

  const money = [
    { label: 'Gross collected', value: formatINR(s.gross_collected), hint: 'All captured payments' },
    { label: 'Onboarding fees', value: formatINR(s.onboarding_revenue), hint: 'Pandit verification' },
    { label: 'Platform fees', value: formatINR(s.platform_fee_revenue), hint: 'Completed bookings' },
    { label: 'Dakshina tips', value: formatINR(s.tips_total), hint: 'Passed to Pandits' },
    { label: 'Samagri sales', value: formatINR(s.samagri_sales ?? 0), hint: 'Paid deliveries + delivered kits', href: '/admin/orders?status=ALL' },
    { label: 'Refunds due', value: formatINR(s.refunds_due), hint: 'Bookings + Samagri orders', alert: s.refunds_due > 0, href: '/admin/transactions#refunds' },
  ];
  const counts = [
    { label: 'Devotees', value: s.total_users },
    { label: 'Pandits', value: s.total_priests },
    { label: 'Active Pandits', value: s.active_priests },
    { label: 'Pending verifications', value: s.pending_verifications, alert: s.pending_verifications > 0, href: '/admin/priests?status=PENDING' },
    { label: 'Total bookings', value: s.total_bookings },
    { label: 'Open bookings', value: s.open_bookings },
    { label: 'Completed', value: s.completed_bookings },
    { label: 'Cancelled', value: s.cancelled_bookings },
    { label: 'Open Samagri orders', value: s.samagri_orders_open ?? 0, alert: (s.samagri_orders_open ?? 0) > 0, href: '/admin/orders' },
  ];

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Dashboard" />

      <section aria-labelledby="rev-h" className="mt-6">
        <h2 id="rev-h" className="text-sm font-bold tracking-widest text-gold-deep uppercase">
          Revenue
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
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
          <Link href="/admin/transactions" className="btn-ghost btn-sm">
            Transactions <ArrowRight className="h-4 w-4" aria-hidden />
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
                    <span className="font-semibold text-sandalwood">{b.poojas?.name}</span>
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
