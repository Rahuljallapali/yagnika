import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { formatINR, localized, SAMAGRI_ORDER_STATUS_META_I18N, todayIST, type Payment, type Refund, type Translations } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL, formatDateTimeL } from '@/lib/i18n/format';
import { ORDER_ITEMS_EMBED } from '@/lib/samagri';
import type { OrderWithItems } from '@/components/samagri/OrderParts';
import { ReceiptFacts, ReceiptRows, ReceiptSheet } from '@/components/receipt/Receipt';
import { PrintButton } from '@/components/receipt/PrintButton';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.receipt.orderReceipt };
}

export default async function OrderReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], `/user/orders/${id}/receipt`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}, poojas(name, translations)`).eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!data) notFound();
  const o = data as OrderWithItems & { poojas: { name: string; translations?: Translations | null } | null };
  // Receipts are for paid orders only; kits brought by a Pandit are on the booking's receipt.
  if (o.payment_status !== 'PAID' || o.fulfilment !== 'DELIVERY') redirect(`/user/orders/${o.id}`);
  const [{ locale, t, fmt }, { data: pays }, { data: refundRows }] = await Promise.all([
    getI18n(),
    supabase.from('payments').select('*').eq('samagri_order_id', id).in('status', ['CAPTURED', 'REFUNDED']).order('created_at'),
    supabase.from('refunds').select('*').eq('samagri_order_id', id).neq('status', 'FAILED').order('created_at'),
  ]);
  const refunds = (refundRows ?? []) as Refund[];
  const R = t.receipt;
  const payments = (pays ?? []) as Payment[];
  const nameOf = (i: OrderWithItems['samagri_order_items'][number]) => (i.samagri_items ? localized(i.samagri_items, 'name', locale) : i.item_name);

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 print:p-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/user/orders/${o.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
          <ChevronLeft className="h-4 w-4" aria-hidden /> {R.back}
        </Link>
        <PrintButton label={R.print} />
      </div>
      <ReceiptSheet title={R.orderReceipt} code={`${R.orderCode} ${o.order_code}`} issued={fmt(R.issued, { date: formatDateL(todayIST(), locale) })} footer={R.footer}>
        <ReceiptFacts
          facts={[
            [t.history.pooja, o.poojas ? localized(o.poojas, 'name', locale) : t.orders.samagriOrder],
            [R.orderedOn, formatDateTimeL(o.created_at, locale)],
            [R.deliverTo, [o.contact_name, o.address_line, o.locality, o.city].filter(Boolean).join(', ') + (o.pincode ? ` – ${o.pincode}` : '')],
            [R.status, SAMAGRI_ORDER_STATUS_META_I18N[locale][o.status].label],
          ]}
        />
        <table className="w-full text-left text-sm">
          <thead className="text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="py-1.5 pr-2">{R.item}</th>
              <th className="py-1.5 pr-2 text-right">{R.qty}</th>
              <th className="py-1.5 text-right">{R.amount}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-dashed divide-line">
            {o.samagri_order_items.map((i) => (
              <tr key={i.samagri_item_id}>
                <td className="py-1.5 pr-2">
                  {nameOf(i)} <span className="text-xs text-muted">· {i.pack_label} · {formatINR(i.unit_price)}</span>
                </td>
                <td className="py-1.5 pr-2 text-right">{i.qty}</td>
                <td className="py-1.5 text-right tabular-nums">{formatINR(i.line_total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ReceiptRows
          rows={[
            { label: R.itemsSubtotal, value: formatINR(o.items_subtotal) },
            { label: R.delivery, value: o.delivery_fee > 0 ? formatINR(o.delivery_fee) : t.common.free },
            ...(o.discount_amount > 0 ? [{ label: `${R.discount}${o.coupon_code ? ` (${o.coupon_code})` : ''}`, value: `−${formatINR(o.discount_amount)}`, tone: 'success' as const }] : []),
            { label: R.total, value: formatINR(o.total_amount), strong: true },
            { label: R.paid, value: formatINR(o.total_amount) },
          ]}
        />
        {refunds.length > 0 ? (
          <ul className="space-y-0.5 text-sm font-semibold text-success">
            {refunds.map((r) => (
              <li key={r.id}>
                {r.status === 'PENDING'
                  ? fmt(t.refunds.pending, { amount: formatINR(r.amount) })
                  : r.status === 'PROCESSED'
                    ? fmt(t.refunds.processed, { amount: formatINR(r.amount), date: formatDateL(r.processed_at ?? r.created_at, locale) })
                    : fmt(t.refunds.manual, { amount: formatINR(r.amount) })}
              </li>
            ))}
          </ul>
        ) : (
          o.refunded_at && <p className="text-sm font-semibold text-success">{fmt(R.refunded, { amount: formatINR(o.total_amount), date: formatDateL(o.refunded_at, locale) })}</p>
        )}
        <section>
          <h2 className="text-xs font-bold tracking-widest text-gold-deep uppercase">{R.payments}</h2>
          {payments.length === 0 ? (
            <p className="mt-1 text-muted">{o.total_amount === 0 ? t.offers.free : R.noPayments}</p>
          ) : (
            <table className="mt-2 w-full text-left text-sm">
              <tbody className="divide-y divide-dashed divide-line">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{formatDateTimeL(p.captured_at ?? p.created_at, locale)}</td>
                    <td className="py-1.5 pr-2">
                      {p.method === 'CASH' ? R.cash : p.method === 'UPI_MANUAL' ? `UPI · UTR ${p.utr ?? ''}` : R.online}
                      {p.razorpay_payment_id && (
                        <span className="block font-mono text-[11px] text-muted">
                          {R.reference} {p.razorpay_payment_id}
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 text-right font-semibold whitespace-nowrap tabular-nums">{formatINR(p.amount_paise / 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </ReceiptSheet>
    </div>
  );
}
