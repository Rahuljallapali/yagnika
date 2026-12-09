'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { IndianRupee, LifeBuoy, MapPin, Package, ReceiptText, RotateCcw, XCircle } from 'lucide-react';
import { devoteeCanCancelOrder, formatINR, localized, type SamagriOrder, type Translations } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import { createClient } from '@/lib/supabase/client';
import { usePayment } from '@/components/payments/usePayment';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/useUpiStatus';
import { OrderItemsTable, OrderStatusBadge, OrderStatusStepper, OrderTotals, type OrderWithItems } from '@/components/samagri/OrderParts';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { LiveDot } from '@/components/brand/Diya';
import { RefundStatus } from '@/components/payments/RefundStatus';

type Order = OrderWithItems & { poojas: { name: string; slug: string; translations?: Translations | null } | null };

export function OrderTracker({ initialOrder }: { initialOrder: Order }) {
  const supabase = createClient();
  const { locale, t, fmt } = useI18n();
  const o = t.orders;
  const [order, setOrder] = useState<Order>(initialOrder);
  const [live, setLive] = useState(false);

  const refetch = useCallback(async () => {
    const { data } = await supabase.from('samagri_orders').select('*').eq('id', initialOrder.id).maybeSingle();
    if (data) setOrder((o) => ({ ...o, ...(data as SamagriOrder) }));
  }, [initialOrder.id, supabase]);

  useEffect(() => {
    const channel = supabase
      .channel(`samagri-order-${initialOrder.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'samagri_orders', filter: `id=eq.${initialOrder.id}` }, (payload) =>
        setOrder((o) => ({ ...o, ...(payload.new as SamagriOrder) })),
      )
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void refetch();
      });
    const onVisible = () => document.visibilityState === 'visible' && void refetch();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [initialOrder.id, refetch, supabase]);

  const razorpay = usePayment({ onCaptured: () => void refetch(), onUpiSubmitted: () => void refetch() });
  const upiOrder = useUpiStatus({ purpose: 'SAMAGRI_ORDER', orderId: order.id }, order.updated_at);
  const isDelivery = order.fulfilment === 'DELIVERY';
  const paidThenCancelled = order.status === 'CANCELLED' && order.payment_status === 'PAID';

  return (
    <div className="mt-4">
      {razorpay.dialog}
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-saffron to-vermilion text-white">
          <Package className="h-8 w-8" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{order.order_code}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{order.poojas ? fmt(o.samagriFor, { name: localized(order.poojas, 'name', locale) }) : o.samagriOrder}</h1>
          <p className="mt-0.5 text-sm text-sandalwood-soft">
            {fmt(o.ordered, { date: formatDateTimeL(order.created_at, locale) })} · {isDelivery ? o.homeDelivery : o.broughtByPandit}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? t.common.liveUpdates : t.common.connecting}
        </span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card-arch px-5 pt-7 pb-6" aria-label={o.progress}>
            <OrderStatusStepper order={order} />
            {order.status === 'PENDING_PAYMENT' && isDelivery && (upiOrder.pending || upiOrder.rejected) && <UpiStatusNote status={upiOrder} kind="order" className="mt-5" />}
        {order.status === 'PENDING_PAYMENT' && isDelivery && !upiOrder.pending && (
              <Alert tone="warning" title={o.paymentPending} className="mt-5">
                {fmt(o.paymentPendingText, { amount: formatINR(order.total_amount) })}
                <div className="mt-3">
                  <button type="button" className="btn-primary btn-sm" disabled={razorpay.busy} onClick={() => razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: order.id }, { amount: order.total_amount, note: order.order_code })}>
                    <IndianRupee className="h-4 w-4" aria-hidden /> {fmt(o.payNow, { amount: formatINR(order.total_amount) })}
                  </button>
                </div>
              </Alert>
            )}
            {paidThenCancelled && <RefundStatus orderId={order.id} expected={order.refunded_at ? 0 : order.total_amount} refreshKey={order.updated_at} className="mt-5" />}
            {!paidThenCancelled && order.payment_status === 'PAID' && <RefundStatus orderId={order.id} expected={0} refreshKey={order.updated_at} className="mt-5" />}
            {!isDelivery && order.booking_id && (
              <p className="mt-5 text-sm text-sandalwood-soft">
                {o.followsBooking}{' '}
                <Link href={`/user/bookings/${order.booking_id}`} className="font-semibold text-saffron hover:underline">
                  {o.viewBooking}
                </Link>
              </p>
            )}
          </section>

          <section className="card px-5 py-5" aria-labelledby="items-h">
            <h2 id="items-h" className="text-base font-bold">
              {o.items}
            </h2>
            <OrderItemsTable items={order.samagri_order_items} className="mt-2" />
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card px-5 py-5" aria-labelledby="pay-h">
            <div className="flex items-center justify-between gap-2">
              <h2 id="pay-h" className="text-base font-bold">
                {o.payment}
              </h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="mt-3">
              <OrderTotals order={order} />
            </div>
            <p className="mt-3 text-xs text-muted">
              {order.payment_status === 'PAID'
                ? `${order.paid_at ? fmt(o.paidOn, { date: formatDateTimeL(order.paid_at, locale) }) : o.paid}${order.refunded_at ? ` · ${o.refunded}` : ''}`
                : isDelivery
                  ? o.notPaid
                  : o.paidWithBooking}
            </p>
            {isDelivery && order.payment_status === 'PAID' && (
              <Link href={`/user/orders/${order.id}/receipt`} className="btn-ghost btn-sm mt-3 w-full">
                <ReceiptText className="h-4 w-4" aria-hidden /> {t.history.receipt}
              </Link>
            )}
            <Link href={`/support?order=${order.id}`} className="btn-ghost btn-sm mt-1 w-full" data-testid="contact-support">
              <LifeBuoy className="h-4 w-4" aria-hidden /> {t.support.contactOrder}
            </Link>
          </section>

          {isDelivery && order.address_line && (
            <section className="card px-5 py-5 text-sm" aria-labelledby="addr-h">
              <h2 id="addr-h" className="flex items-center gap-2 text-base font-bold">
                <MapPin className="h-4 w-4 text-saffron" aria-hidden /> {o.deliveryAddress}
              </h2>
              <p className="mt-2 font-semibold text-sandalwood">{order.contact_name}</p>
              <p className="text-sandalwood-soft">{order.contact_phone}</p>
              <p className="mt-1 text-sandalwood">
                {order.address_line}, {order.locality}, {order.city} – {order.pincode}
              </p>
              {order.notes && <p className="mt-2 text-xs text-muted">{fmt(o.notes, { notes: order.notes })}</p>}
            </section>
          )}

          {isDelivery && devoteeCanCancelOrder(order.status) && <CancelOrder orderId={order.id} paid={order.payment_status === 'PAID'} onCancelled={refetch} />}

          {order.poojas && (
            <Link href={`/poojas/${order.poojas.slug}`} className="btn-ghost w-full">
              <RotateCcw className="h-4 w-4" aria-hidden /> {fmt(o.orderAgain, { name: localized(order.poojas, 'name', locale) })}
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}

function CancelOrder({ orderId, paid, onCancelled }: { orderId: string; paid: boolean; onCancelled: () => void }) {
  const { t, err: errText } = useI18n();
  const o = t.orders;
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('cancel_samagri_order', { p_order_id: orderId, p_reason: reason.trim() || null });
    setBusy(false);
    if (err) return setError(errText(err));
    setOpen(false);
    onCancelled();
  }

  return (
    <>
      <button type="button" className="btn-danger w-full" onClick={() => setOpen(true)}>
        <XCircle className="h-4 w-4" aria-hidden /> {o.cancel}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={o.cancelTitle}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              {o.keep}
            </button>
            <button type="button" className="btn-secondary" onClick={cancel} disabled={busy}>
              {busy ? <Spinner label={o.cancelling} /> : o.cancel}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">{paid ? o.refundWillBe : o.noPaymentTaken}</p>
        <label htmlFor="cancel-order-reason" className="label mt-4">
          {o.reason} <span className="font-normal text-muted">{t.common.optionalParen}</span>
        </label>
        <textarea id="cancel-order-reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </>
  );
}
