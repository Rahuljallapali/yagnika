import type { Metadata } from 'next';
import Link from 'next/link';
import {
  formatDateTimeIST,
  formatINR,
  PAYMENT_PURPOSE_LABEL,
  type AdminOfferStats,
  type Booking,
  type Refund,
  type Payment,
  type PaymentMethod,
  type PaymentPurpose,
  type PaymentStatus,
} from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { StatusBadge } from '@/components/ui/Feedback';
import { MarkRefundedButton } from './MarkRefundedButton';
import { RetrySurplusRefundButton } from './RetrySurplusRefundButton';

export const metadata: Metadata = { title: 'Transactions' };

const PURPOSES = Object.keys(PAYMENT_PURPOSE_LABEL) as PaymentPurpose[];
const STATUSES: PaymentStatus[] = ['CREATED', 'CAPTURED', 'FAILED', 'REFUNDED'];
const METHODS: PaymentMethod[] = ['RAZORPAY', 'UPI_MANUAL', 'CASH'];
const LIMIT = 500;

type PaymentRow = Payment & {
  profiles: { full_name: string | null; email: string | null } | null;
  bookings: { booking_code: string } | null;
  samagri_orders: { order_code: string } | null;
};
type RefundRow = Booking & { poojas: { name: string } | null; profiles: { full_name: string | null; email: string | null; phone: string | null } | null };

type RefundLogRow = Refund & {
  devotee: { full_name: string | null; email: string | null } | null;
  creator: { full_name: string | null } | null;
  bookings: { id: string; booking_code: string } | null;
  samagri_orders: { id: string; order_code: string } | null;
};
const REFUND_TONE: Record<Refund['status'], 'done' | 'waiting' | 'cancelled' | 'neutral'> = { PROCESSED: 'done', PENDING: 'waiting', FAILED: 'cancelled', MANUAL: 'neutral' };

type SP = { purpose?: string; status?: string; method?: string; from?: string; to?: string };

const statusTone = (s: PaymentStatus) => (s === 'CAPTURED' ? 'done' : s === 'FAILED' ? 'cancelled' : s === 'REFUNDED' ? 'neutral' : 'waiting');

export default async function TransactionsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/transactions');

  let q = supabase
    .from('payments')
    .select('id, user_id, booking_id, purpose, method, amount_paise, currency, status, surplus, refunded_paise, utr, razorpay_order_id, razorpay_payment_link_id, razorpay_payment_id, created_at, captured_at, profiles!payments_user_id_fkey(full_name, email), bookings!payments_booking_id_fkey(booking_code), samagri_orders!payments_samagri_order_id_fkey(order_code)')
    .order('created_at', { ascending: false })
    .limit(LIMIT);
  if (sp.purpose && PURPOSES.includes(sp.purpose as PaymentPurpose)) q = q.eq('purpose', sp.purpose);
  if (sp.status && STATUSES.includes(sp.status as PaymentStatus)) q = q.eq('status', sp.status);
  if (sp.method && METHODS.includes(sp.method as PaymentMethod)) q = q.eq('method', sp.method);
  if (sp.from && /^\d{4}-\d{2}-\d{2}$/.test(sp.from)) q = q.gte('created_at', new Date(`${sp.from}T00:00:00+05:30`).toISOString());
  if (sp.to && /^\d{4}-\d{2}-\d{2}$/.test(sp.to)) q = q.lt('created_at', new Date(new Date(`${sp.to}T00:00:00+05:30`).getTime() + 86400000).toISOString());

  const [{ data: payments, error }, { data: refunds, error: refundErr }, { data: offerStats }, { data: refundLog }] = await Promise.all([
    q,
    supabase
      .from('bookings')
      .select('*, poojas(name), profiles!bookings_user_id_fkey(full_name, email, phone)')
      .eq('status', 'CANCELLED')
      .gt('amount_paid', 0)
      .is('refunded_at', null)
      .order('cancelled_at', { ascending: false }),
    supabase.rpc('admin_offer_stats'),
    supabase
      .from('refunds')
      .select('*, devotee:profiles!refunds_user_id_fkey(full_name, email), creator:profiles!refunds_created_by_fkey(full_name), bookings(id, booking_code), samagri_orders(id, order_code)')
      .order('created_at', { ascending: false })
      .limit(200),
  ]);
  const refundRowsAll = (refundLog ?? []) as unknown as RefundLogRow[];
  const offerDiscounts = ((offerStats ?? []) as AdminOfferStats[]).reduce((n, s) => n + s.discount_total, 0);
  if (error) throw new Error(`Could not load payments: ${error.message}`);
  if (refundErr) throw new Error(`Could not load refunds: ${refundErr.message}`);

  const rows = (payments ?? []) as unknown as PaymentRow[];
  const refundRows = (refunds ?? []) as RefundRow[];
  const sum = (list: PaymentRow[]) => list.reduce((n, p) => n + p.amount_paise, 0) / 100;
  const captured = rows.filter((p) => p.status === 'CAPTURED' && !p.surplus);
  const totals = [
    { label: 'Captured', value: formatINR(sum(captured)), sub: `${captured.length} payments` },
    { label: 'Online (Razorpay)', value: formatINR(sum(captured.filter((p) => p.method === 'RAZORPAY'))) },
    { label: 'Cash recorded', value: formatINR(sum(captured.filter((p) => p.method === 'CASH'))) },
    { label: 'UPI (verified)', value: formatINR(sum(captured.filter((p) => p.method === 'UPI_MANUAL'))) },
    { label: 'Pending / created', value: formatINR(sum(rows.filter((p) => p.status === 'CREATED'))), sub: `${rows.filter((p) => p.status === 'CREATED').length} payments` },
    { label: 'Failed', value: String(rows.filter((p) => p.status === 'FAILED').length) },
    { label: 'Offer discounts', value: formatINR(offerDiscounts), sub: 'All time, borne by Yagnika', href: '/admin/offers' },
  ];
  const refundTotal = refundRows.reduce((n, b) => n + b.amount_paid, 0);

  const select = (name: keyof SP, label: string, options: { v: string; l: string }[]) => (
    <div>
      <label htmlFor={`t-${name}`} className="label">
        {label}
      </label>
      <select id={`t-${name}`} name={name} defaultValue={sp[name] ?? ''} className="input">
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.v} value={o.v}>
            {o.l}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Transactions" />

      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-3 lg:grid-cols-[repeat(5,1fr)_auto] lg:items-end">
        {select(
          'purpose',
          'Purpose',
          PURPOSES.map((p) => ({ v: p, l: PAYMENT_PURPOSE_LABEL[p] })),
        )}
        {select(
          'status',
          'Status',
          STATUSES.map((s) => ({ v: s, l: s.charAt(0) + s.slice(1).toLowerCase() })),
        )}
        {select(
          'method',
          'Method',
          METHODS.map((m) => ({ v: m, l: m === 'CASH' ? 'Cash' : m === 'UPI_MANUAL' ? 'UPI (manual)' : 'Razorpay' })),
        )}
        <div>
          <label htmlFor="t-from" className="label">
            From
          </label>
          <input id="t-from" type="date" name="from" defaultValue={sp.from ?? ''} className="input" />
        </div>
        <div>
          <label htmlFor="t-to" className="label">
            To
          </label>
          <input id="t-to" type="date" name="to" defaultValue={sp.to ?? ''} className="input" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Filter
          </button>
          <Link href="/admin/transactions" className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {totals.map((t) => {
          const body = (
            <>
              <dt className="text-xs font-semibold text-muted">{t.label}</dt>
              <dd className="mt-1 font-heading text-lg font-bold text-sandalwood">{t.value}</dd>
              {t.sub && <dd className="text-[11px] text-muted">{t.sub}</dd>}
            </>
          );
          return 'href' in t && t.href ? (
            <Link key={t.label} href={t.href} className="card px-4 py-3 hover:border-saffron">
              {body}
            </Link>
          ) : (
            <div key={t.label} className="card px-4 py-3">
              {body}
            </div>
          );
        })}
      </dl>
      {rows.length === LIMIT && <p className="mt-2 text-xs text-muted">Showing the latest {LIMIT} payments — narrow the filters to see older ones. Totals cover the rows shown.</p>}

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Created</th>
              <th className="px-4 py-3">Payer</th>
              <th className="px-4 py-3">Purpose</th>
              <th className="px-4 py-3">Booking / order</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3">Reference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-6 text-center text-muted">
                  No payments match these filters.
                </td>
              </tr>
            )}
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-sand/30">
                <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTimeIST(p.created_at)}</td>
                <td className="px-4 py-2.5">{p.profiles?.full_name ?? p.profiles?.email ?? '—'}</td>
                <td className="px-4 py-2.5">{PAYMENT_PURPOSE_LABEL[p.purpose]}</td>
                <td className="px-4 py-2.5 font-mono text-xs">{p.bookings?.booking_code ?? p.samagri_orders?.order_code ?? '—'}</td>
                <td className="px-4 py-2.5">
                  {p.method === 'CASH' ? 'Cash' : p.method === 'UPI_MANUAL' ? 'UPI' : 'Razorpay'}
                  {p.method === 'UPI_MANUAL' && p.utr && <span className="block font-mono text-[11px] text-muted">UTR {p.utr}</span>}
                </td>
                <td className="px-4 py-2.5">
                  <StatusBadge tone={statusTone(p.status)}>{p.status}</StatusBadge>
                  {p.surplus && (
                    <span className="block text-[11px] font-semibold text-danger" title="Paid twice, or after cancelling: not counted. Approve the refund to return it.">
                      Duplicate · not counted
                    </span>
                  )}
                  {p.surplus && p.status === 'CAPTURED' && p.method === 'RAZORPAY' && p.refunded_paise === 0 && <RetrySurplusRefundButton paymentId={p.id} amount={p.amount_paise / 100} />}
                </td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatINR(p.amount_paise / 100)}</td>
                <td className="px-4 py-2.5 font-mono text-[11px] text-muted">{p.razorpay_payment_id ?? p.razorpay_order_id ?? p.razorpay_payment_link_id ?? p.id.slice(0, 8)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section id="refund-log" aria-labelledby="rlog-h" className="mt-12 scroll-mt-24">
        <h2 id="rlog-h" className="text-xl font-bold">
          Refunds
        </h2>
        <p className="mt-1 text-sm text-muted">
          Every refund issued — through Razorpay (PENDING until Razorpay confirms, then PROCESSED) or recorded manually. FAILED ones were released and can be retried from the booking / order; for a duplicate payment, use “Approve refund” on its row above. No refund is ever sent without an admin approving it.
        </p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">For</th>
                <th className="px-4 py-3">Devotee / Pandit</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Razorpay refund</th>
                <th className="px-4 py-3">By</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {refundRowsAll.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted">
                    No refunds yet.
                  </td>
                </tr>
              )}
              {refundRowsAll.map((r) => (
                <tr key={r.id} className="hover:bg-sand/30">
                  <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTimeIST(r.created_at)}</td>
                  <td className="px-4 py-2.5">
                    {r.kind === 'BOOKING' && r.bookings ? (
                      <Link href={`/admin/bookings/${r.bookings.id}`} className="font-mono text-xs text-saffron hover:underline">
                        {r.bookings.booking_code}
                      </Link>
                    ) : r.kind === 'ORDER' && r.samagri_orders ? (
                      <Link href="/admin/orders?status=ALL" className="font-mono text-xs text-saffron hover:underline">
                        {r.samagri_orders.order_code}
                      </Link>
                    ) : r.kind === 'ONBOARDING' ? (
                      <Link href={`/admin/pandits/${r.user_id}`} className="text-xs text-saffron hover:underline">
                        Joining fee
                      </Link>
                    ) : (
                      '—'
                    )}
                    {r.reason && <span className="block max-w-56 truncate text-[11px] text-muted">{r.reason}</span>}
                  </td>
                  <td className="px-4 py-2.5">{r.devotee?.full_name ?? r.devotee?.email ?? '—'}</td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone={REFUND_TONE[r.status]}>{r.status}</StatusBadge>
                    {r.error && <span className="block max-w-48 truncate text-[11px] text-danger">{r.error}</span>}
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[11px] text-muted">{r.razorpay_refund_id ?? '—'}</td>
                  <td className="px-4 py-2.5 text-xs">{r.creator?.full_name ?? 'System'}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatINR(r.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section id="refunds" aria-labelledby="ref-h" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ref-h" className="text-xl font-bold">
            Refunds due
          </h2>
          <p className="font-heading text-lg font-bold text-danger">{formatINR(refundTotal)}</p>
        </div>
        <p className="mt-1 text-sm text-muted">Cancelled bookings where the devotee had already paid. Issue the refund in the Razorpay dashboard (or in cash), then mark it refunded here — the booking&apos;s payments move to REFUNDED. Samagri order refunds are under{' '}
          <Link href="/admin/orders#refunds" className="font-semibold text-saffron hover:underline">
            Samagri orders
          </Link>
          .
        </p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Devotee</th>
                <th className="px-4 py-3">Cancelled</th>
                <th className="px-4 py-3">Reason</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {refundRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    No refunds due.
                  </td>
                </tr>
              )}
              {refundRows.map((b) => (
                <tr key={b.id} className="hover:bg-sand/30">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-sandalwood">{b.poojas?.name}</span>
                    <span className="block font-mono text-xs text-muted">{b.booking_code}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {b.profiles?.full_name ?? '—'}
                    <span className="block text-xs text-muted">{b.profiles?.email ?? b.profiles?.phone ?? ''}</span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{b.cancelled_at ? formatDateTimeIST(b.cancelled_at) : '—'}</td>
                  <td className="max-w-64 px-4 py-2.5 text-xs">{b.cancel_reason ?? '—'}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-danger">{formatINR(b.amount_paid)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <MarkRefundedButton bookingId={b.id} bookingCode={b.booking_code} amount={b.amount_paid} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
