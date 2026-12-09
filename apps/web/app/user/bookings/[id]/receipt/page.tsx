import { paymentSplit } from '@/lib/payment-split';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { BOOKING_STATUS_META_I18N, formatINR, localized, PAYMENT_PURPOSE_LABEL, PAYMENT_STATUS_LABEL_I18N, SAMAGRI_OPTION_LABEL_I18N, todayIST, type Payment, type Refund } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL, formatDateTimeL, muhuratLabelL } from '@/lib/i18n/format';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { ReceiptFacts, ReceiptRows, ReceiptSheet } from '@/components/receipt/Receipt';
import { PrintButton } from '@/components/receipt/PrintButton';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.receipt.bookingReceipt };
}

export default async function BookingReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], `/user/bookings/${id}/receipt`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`).eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!data) notFound();
  const b = data as BookingWithPooja;
  const [{ locale, t, fmt }, { data: priv }, { data: pays }, { data: priest }, { data: refundRows }] = await Promise.all([
    getI18n(),
    supabase.from('booking_private').select('contact_name, address_line').eq('booking_id', id).maybeSingle(),
    supabase.from('payments').select('*').eq('booking_id', id).in('status', ['CAPTURED', 'REFUNDED']).order('created_at'),
    b.priest_id ? supabase.from('priest_directory').select('full_name').eq('id', b.priest_id).maybeSingle() : Promise.resolve({ data: null }),
    supabase.from('refunds').select('*').eq('booking_id', id).neq('status', 'FAILED').order('created_at'),
  ]);
  const refunds = (refundRows ?? []) as Refund[];
  const R = t.receipt;
  const payments = (pays ?? []) as Payment[];
  const due = b.status === 'CANCELLED' ? 0 : Math.max(0, b.total_amount - b.amount_paid);
  const split = paymentSplit(b);
  const contact = priv as { contact_name: string; address_line: string } | null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6 print:p-0">
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link href={`/user/bookings/${b.id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
          <ChevronLeft className="h-4 w-4" aria-hidden /> {R.back}
        </Link>
        <PrintButton label={R.print} />
      </div>
      <ReceiptSheet title={R.bookingReceipt} code={`${R.bookingCode} ${b.booking_code}`} issued={fmt(R.issued, { date: formatDateL(todayIST(), locale) })} footer={R.footer}>
        <ReceiptFacts
          facts={[
            [t.history.pooja, b.poojas ? localized(b.poojas, 'name', locale) : t.history.retiredPooja],
            [R.scheduled, `${formatDateTimeL(b.scheduled_start, locale)} · ${muhuratLabelL(b.muhurat_label, locale)}`],
            [R.pandit, (priest as { full_name: string } | null)?.full_name ?? '—'],
            [R.billedTo, contact ? `${contact.contact_name}, ${contact.address_line}, ${b.locality}, ${b.city} – ${b.pincode}` : `${b.locality}, ${b.city}`],
            [R.status, BOOKING_STATUS_META_I18N[locale][b.status].label],
            [R.paymentStatus, PAYMENT_STATUS_LABEL_I18N[locale][b.payment_status]],
          ]}
        />
        <ReceiptRows
          rows={[
            { label: R.dakshina, value: formatINR(b.dakshina_amount) },
            { label: R.samagri, value: b.samagri_amount > 0 ? formatINR(b.samagri_amount) : SAMAGRI_OPTION_LABEL_I18N[locale].SELF },
            ...(b.platform_fee > 0 || !split.commission ? [{ label: R.platformFee, value: formatINR(b.platform_fee) }] : []),
            ...(b.discount_amount > 0 ? [{ label: `${R.discount}${b.coupon_code ? ` (${b.coupon_code})` : ''}`, value: `−${formatINR(b.discount_amount)}`, tone: 'success' as const }] : []),
            { label: R.total, value: formatINR(b.total_amount), strong: true },
            ...(split.commission
              ? [
                  { label: split.onlinePaid ? t.commission.paidOnline : t.commission.dueOnline, value: formatINR(split.online) },
                  ...(b.status !== 'CANCELLED'
                    ? [{ label: split.directSettled ? t.commission.toPanditSettled : t.commission.toPandit, value: formatINR(split.direct), tone: split.directSettled ? ('success' as const) : undefined }]
                    : []),
                ]
              : [{ label: R.paid, value: formatINR(b.amount_paid) }, ...(due > 0 ? [{ label: R.balance, value: formatINR(due) }] : [])]),
            ...(b.tip_amount > 0 ? [{ label: R.tips, value: formatINR(b.tip_amount), tone: 'muted' as const }] : []),
          ]}
        />
        {b.cancellation_fee > 0 && (
          <p className="text-sm text-sandalwood">
            {t.cancelPolicy.fee}: {formatINR(b.cancellation_fee)}
          </p>
        )}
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
          b.refunded_at && <p className="text-sm font-semibold text-success">{fmt(R.refunded, { amount: formatINR(b.amount_paid), date: formatDateL(b.refunded_at, locale) })}</p>
        )}
        <section>
          <h2 className="text-xs font-bold tracking-widest text-gold-deep uppercase">{R.payments}</h2>
          {payments.length === 0 ? (
            <p className="mt-1 text-muted">{R.noPayments}</p>
          ) : (
            <table className="mt-2 w-full text-left text-sm">
              <tbody className="divide-y divide-dashed divide-line">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-1.5 pr-2 whitespace-nowrap">{formatDateTimeL(p.captured_at ?? p.created_at, locale)}</td>
                    <td className="py-1.5 pr-2">
                      {locale === 'en' ? PAYMENT_PURPOSE_LABEL[p.purpose] : p.purpose === 'DAKSHINA_TIP' ? R.tips : t.tracker.payment} · {p.method === 'CASH' ? R.cash : p.method === 'UPI_MANUAL' ? `UPI · UTR ${p.utr ?? ''}` : R.online}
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
