'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { IndianRupee, MapPin, Package, RotateCcw, XCircle } from 'lucide-react';
import { devoteeCanCancelOrder, formatDateTimeIST, formatINR, friendlyError, type SamagriOrder } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useRazorpay } from '@/components/payments/useRazorpay';
import { OrderItemsTable, OrderStatusBadge, OrderStatusStepper, OrderTotals, type OrderWithItems } from '@/components/samagri/OrderParts';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { LiveDot } from '@/components/brand/Diya';

type Order = OrderWithItems & { poojas: { name: string; slug: string } | null };

export function OrderTracker({ initialOrder }: { initialOrder: Order }) {
  const supabase = createClient();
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

  const razorpay = useRazorpay({ onCaptured: () => void refetch() });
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
          <h1 className="text-2xl font-bold sm:text-3xl">{order.poojas ? `Samagri for ${order.poojas.name}` : 'Samagri order'}</h1>
          <p className="mt-0.5 text-sm text-sandalwood-soft">
            Ordered {formatDateTimeIST(order.created_at)} · {isDelivery ? 'Home delivery' : 'Brought by your Pandit'}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? 'Live updates on' : 'Connecting…'}
        </span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <section className="card-arch px-5 pt-7 pb-6" aria-label="Order status">
            <OrderStatusStepper order={order} />
            {order.status === 'PENDING_PAYMENT' && isDelivery && (
              <Alert tone="warning" title="Payment pending" className="mt-5">
                Your order is placed once the payment of {formatINR(order.total_amount)} is received.
                <div className="mt-3">
                  <button type="button" className="btn-primary btn-sm" disabled={razorpay.busy} onClick={() => razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: order.id })}>
                    <IndianRupee className="h-4 w-4" aria-hidden /> Pay now {formatINR(order.total_amount)}
                  </button>
                </div>
              </Alert>
            )}
            {paidThenCancelled && (
              <Alert tone={order.refunded_at ? 'success' : 'info'} title={order.refunded_at ? 'Refunded' : 'Refund in progress'} className="mt-5">
                {order.refunded_at
                  ? `${formatINR(order.total_amount)} was refunded to your original payment method on ${formatDateTimeIST(order.refunded_at)}.`
                  : `You paid ${formatINR(order.total_amount)} for this order. Our team will refund it to your original payment method.`}
              </Alert>
            )}
            {!isDelivery && order.booking_id && (
              <p className="mt-5 text-sm text-sandalwood-soft">
                This kit follows its pooja booking.{' '}
                <Link href={`/user/bookings/${order.booking_id}`} className="font-semibold text-saffron hover:underline">
                  View booking
                </Link>
              </p>
            )}
          </section>

          <section className="card px-5 py-5" aria-labelledby="items-h">
            <h2 id="items-h" className="text-base font-bold">
              Items
            </h2>
            <OrderItemsTable items={order.samagri_order_items} className="mt-2" />
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card px-5 py-5" aria-labelledby="pay-h">
            <div className="flex items-center justify-between gap-2">
              <h2 id="pay-h" className="text-base font-bold">
                Payment
              </h2>
              <OrderStatusBadge status={order.status} />
            </div>
            <div className="mt-3">
              <OrderTotals order={order} />
            </div>
            <p className="mt-3 text-xs text-muted">
              {order.payment_status === 'PAID'
                ? `Paid${order.paid_at ? ` on ${formatDateTimeIST(order.paid_at)}` : ''}${order.refunded_at ? ' · refunded' : ''}`
                : isDelivery
                  ? 'Not paid yet'
                  : 'Paid together with your pooja booking'}
            </p>
          </section>

          {isDelivery && order.address_line && (
            <section className="card px-5 py-5 text-sm" aria-labelledby="addr-h">
              <h2 id="addr-h" className="flex items-center gap-2 text-base font-bold">
                <MapPin className="h-4 w-4 text-saffron" aria-hidden /> Delivery address
              </h2>
              <p className="mt-2 font-semibold text-sandalwood">{order.contact_name}</p>
              <p className="text-sandalwood-soft">{order.contact_phone}</p>
              <p className="mt-1 text-sandalwood">
                {order.address_line}, {order.locality}, {order.city} – {order.pincode}
              </p>
              {order.notes && <p className="mt-2 text-xs text-muted">Notes: {order.notes}</p>}
            </section>
          )}

          {isDelivery && devoteeCanCancelOrder(order.status) && <CancelOrder orderId={order.id} paid={order.payment_status === 'PAID'} onCancelled={refetch} />}

          {order.poojas && (
            <Link href={`/poojas/${order.poojas.slug}`} className="btn-ghost w-full">
              <RotateCcw className="h-4 w-4" aria-hidden /> Order Samagri for {order.poojas.name} again
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}

function CancelOrder({ orderId, paid, onCancelled }: { orderId: string; paid: boolean; onCancelled: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancel() {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('cancel_samagri_order', { p_order_id: orderId, p_reason: reason.trim() || null });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setOpen(false);
    onCancelled();
  }

  return (
    <>
      <button type="button" className="btn-danger w-full" onClick={() => setOpen(true)}>
        <XCircle className="h-4 w-4" aria-hidden /> Cancel order
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Cancel this order?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Keep order
            </button>
            <button type="button" className="btn-secondary" onClick={cancel} disabled={busy}>
              {busy ? <Spinner label="Cancelling…" /> : 'Cancel order'}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">{paid ? 'Your payment will be refunded to the original payment method.' : 'No payment has been taken for this order.'}</p>
        <label htmlFor="cancel-order-reason" className="label mt-4">
          Reason <span className="font-normal text-muted">(optional)</span>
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
