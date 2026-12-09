import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDateTimeIST, formatINR, SAMAGRI_ORDER_STATUS_META, type SamagriOrderStatus } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';
import { LiveOrdersRefresher } from '@/components/samagri/LiveOrdersRefresher';
import { AdminOrdersTable, type AdminOrder } from './AdminOrdersTable';
import { MarkOrderRefundedButton } from './MarkOrderRefundedButton';

export const metadata: Metadata = { title: 'Samagri orders' };

const STATUSES = Object.keys(SAMAGRI_ORDER_STATUS_META) as SamagriOrderStatus[];
const OPEN: SamagriOrderStatus[] = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY'];

type KitRow = AdminOrder & { bookings: { id: string; booking_code: string; status: string; scheduled_start: string } | null };

const SELECT = '*, poojas(name), samagri_order_items(*), profiles!samagri_orders_user_id_fkey(full_name, email, phone)';

export default async function AdminOrdersPage({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const sp = await searchParams;
  const code = (sp.q ?? '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
  const { supabase } = await requireRole(['ADMIN'], '/admin/orders');
  // a specific order code (e.g. from a support conversation) searches every status
  const status = code ? 'ALL' : (sp.status ?? 'OPEN');

  let q = supabase.from('samagri_orders').select(SELECT).eq('fulfilment', 'DELIVERY').order('created_at', { ascending: false }).limit(300);
  if (status === 'OPEN') q = q.in('status', OPEN);
  else if (STATUSES.includes(status as SamagriOrderStatus)) q = q.eq('status', status);
  if (code) q = q.ilike('order_code', `%${code}%`);

  const [{ data: orders, error }, { data: refunds, error: refundErr }, { data: kits, error: kitErr }] = await Promise.all([
    q,
    supabase.from('samagri_orders').select(SELECT).eq('status', 'CANCELLED').eq('payment_status', 'PAID').is('refunded_at', null).order('cancelled_at', { ascending: false }),
    supabase
      .from('samagri_orders')
      .select(`${SELECT}, bookings!samagri_orders_booking_id_fkey(id, booking_code, status, scheduled_start)`)
      .eq('fulfilment', 'WITH_PRIEST')
      .order('created_at', { ascending: false })
      .limit(100),
  ]);
  if (error) throw new Error(`Could not load orders: ${error.message}`);
  if (refundErr) throw new Error(`Could not load refunds: ${refundErr.message}`);
  if (kitErr) throw new Error(`Could not load kit orders: ${kitErr.message}`);

  const refundRows = (refunds ?? []) as AdminOrder[];
  const kitRows = (kits ?? []) as KitRow[];
  const refundTotal = refundRows.reduce((n, o) => n + o.total_amount, 0);

  const filters: { v: string; l: string }[] = [
    { v: 'OPEN', l: 'Open' },
    { v: 'ALL', l: 'All' },
    ...STATUSES.map((s) => ({ v: s, l: SAMAGRI_ORDER_STATUS_META[s].label })),
  ];

  return (
    <div>
      <LiveOrdersRefresher />
      <SectionHeading as="h1" eyebrow="Admin" title="Samagri orders" subtitle="Home-delivery orders move Placed → Packed → Out for delivery → Delivered. Kits brought by Pandits follow their bookings." />

      <nav aria-label="Order status filter" className="mt-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link key={f.v} href={f.v === 'OPEN' ? '/admin/orders' : `/admin/orders?status=${f.v}`} className="chip text-xs" data-active={status === f.v} aria-current={status === f.v ? 'page' : undefined}>
            {f.l}
          </Link>
        ))}
      </nav>

      <AdminOrdersTable orders={(orders ?? []) as AdminOrder[]} />

      <section id="refunds" aria-labelledby="ord-ref-h" className="mt-12 scroll-mt-24">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="ord-ref-h" className="text-xl font-bold">
            Refunds due
          </h2>
          <p className="font-heading text-lg font-bold text-danger">{formatINR(refundTotal)}</p>
        </div>
        <p className="mt-1 text-sm text-muted">Cancelled orders that were already paid. Refund in the Razorpay dashboard, then mark them refunded here.</p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Devotee</th>
                <th className="px-4 py-3">Cancelled</th>
                <th className="px-4 py-3 text-right">Paid</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {refundRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-muted">
                    No refunds due.
                  </td>
                </tr>
              )}
              {refundRows.map((o) => (
                <tr key={o.id} className="hover:bg-sand/30">
                  <td className="px-4 py-2.5">
                    <span className="font-mono text-xs font-semibold text-sandalwood">{o.order_code}</span>
                    <span className="block text-xs text-muted">{o.cancel_reason ?? '—'}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {o.profiles?.full_name ?? o.contact_name ?? '—'}
                    <span className="block text-xs text-muted">{o.profiles?.email ?? o.contact_phone ?? ''}</span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{o.cancelled_at ? formatDateTimeIST(o.cancelled_at) : '—'}</td>
                  <td className="px-4 py-2.5 text-right font-semibold text-danger">{formatINR(o.total_amount)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <MarkOrderRefundedButton orderId={o.id} orderCode={o.order_code} amount={o.total_amount} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="kits-h" className="mt-12">
        <h2 id="kits-h" className="text-xl font-bold">
          Kits brought by Pandits
        </h2>
        <p className="mt-1 text-sm text-muted">Read-only: these are paid with the booking, delivered when the pooja completes and cancelled with the booking.</p>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Kit</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">Devotee</th>
                <th className="px-4 py-3">Items</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {kitRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-muted">
                    No kit orders yet.
                  </td>
                </tr>
              )}
              {kitRows.map((o) => (
                <tr key={o.id} className="hover:bg-sand/30">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-sandalwood">{o.poojas?.name ?? 'Samagri kit'}</span>
                    <span className="block font-mono text-xs text-muted">{o.order_code}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span className="font-mono text-xs">{o.bookings?.booking_code ?? '—'}</span>
                    {o.bookings && <span className="block text-xs text-muted">{formatDateTimeIST(o.bookings.scheduled_start)}</span>}
                  </td>
                  <td className="px-4 py-2.5">{o.profiles?.full_name ?? o.profiles?.email ?? '—'}</td>
                  <td className="px-4 py-2.5">{o.samagri_order_items.reduce((n, i) => n + i.qty, 0)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatINR(o.total_amount)}</td>
                  <td className="px-4 py-2.5">
                    <OrderStatusBadge status={o.status} />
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
