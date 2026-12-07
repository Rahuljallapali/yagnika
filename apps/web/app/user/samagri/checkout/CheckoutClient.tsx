'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { IndianRupee, PackageCheck, Truck } from 'lucide-react';
import {
  cartToInput,
  cartTotals,
  formatINR,
  friendlyError,
  normalizeIndianMobile,
  type Address,
  type CartLine,
  type PlatformSettings,
  type SamagriItem,
  type SamagriOrder,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { clearStoredCart, usePoojaCart } from '@/lib/cart';
import { useAddressPicker } from '@/components/address/useAddressPicker';
import { CartEditor } from '@/components/samagri/CartEditor';
import { useRazorpay } from '@/components/payments/useRazorpay';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Settings = Pick<PlatformSettings, 'delivery_fee' | 'free_delivery_min'>;

export function CheckoutClient({
  userId,
  pooja,
  defaultCart,
  catalog,
  settings,
  addresses,
  defaults,
}: {
  userId: string;
  pooja: { id: string; slug: string; name: string };
  defaultCart: CartLine[];
  catalog: SamagriItem[];
  settings: Settings;
  addresses: Address[];
  defaults: { name: string; phone: string };
}) {
  const router = useRouter();
  const cart = usePoojaCart(pooja.slug, defaultCart, catalog);
  const totals = useMemo(() => cartTotals(cart.lines, settings, true), [cart.lines, settings]);
  const picker = useAddressPicker({ userId, initial: addresses, defaults });
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<SamagriOrder | null>(null);

  const razorpay = useRazorpay({
    onCaptured: () => created && window.setTimeout(() => router.push(`/user/orders/${created.id}`), 1200),
    onClosed: () => created && router.push(`/user/orders/${created.id}`),
  });

  async function placeOrder() {
    setError(null);
    if (created) {
      void razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: created.id });
      return;
    }
    if (totals.itemCount === 0) return setError('Select at least one Samagri item.');
    const problem = picker.validate();
    if (problem || !picker.address) return setError(problem ?? 'Please add a delivery address.');
    const a = picker.address;

    setBusy(true);
    const saveError = await picker.persist();
    if (saveError) {
      setBusy(false);
      return setError(saveError);
    }
    const { data, error: rpcError } = await createClient().rpc('create_samagri_order', {
      p_items: cartToInput(cart.lines),
      p_pooja_id: pooja.id,
      p_contact_name: a.contact_name.trim(),
      p_contact_phone: normalizeIndianMobile(a.contact_phone) ?? a.contact_phone,
      p_address_line: a.address_line.trim(),
      p_locality: a.locality.trim(),
      p_city: a.city.trim(),
      p_pincode: a.pincode.trim(),
      p_lat: a.lat,
      p_lng: a.lng,
      p_notes: notes.trim() || null,
    });
    setBusy(false);
    if (rpcError || !data) return setError(friendlyError(rpcError ?? 'Could not place the order.'));
    const order = data as SamagriOrder;
    setCreated(order);
    clearStoredCart(pooja.slug);
    void razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: order.id });
  }

  // Once the order exists, show the server's amounts (the cart itself has been cleared).
  const shown = created
    ? { subtotal: created.items_subtotal, delivery: created.delivery_fee, discount: created.discount_amount, total: created.total_amount, toFree: 0 }
    : { subtotal: totals.subtotal, delivery: totals.deliveryFee, discount: totals.discount, total: totals.total, toFree: totals.toFreeDelivery };

  return (
    <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_340px]">
      {razorpay.dialog}
      <div className="min-w-0 space-y-8">
        {created ? (
          <Alert tone="success" title={`Order ${created.order_code} created`}>
            Complete the payment to place it. If you close the payment window, you can pay from the order page.
          </Alert>
        ) : (
          <>
            <section aria-labelledby="co-items" className="card-arch px-5 pt-7 pb-6 sm:px-6">
              <h2 id="co-items" className="flex items-center gap-2 text-lg font-bold">
                <PackageCheck className="h-5 w-5 text-saffron" aria-hidden /> Items
              </h2>
              <div className="mt-4">
                <CartEditor
                  idPrefix="checkout-cart"
                  lines={cart.lines}
                  catalog={catalog}
                  customised={cart.customised}
                  onUpdate={cart.update}
                  onAdd={cart.add}
                  onRemove={cart.remove}
                  onReset={cart.reset}
                />
              </div>
            </section>

            <section aria-labelledby="co-addr" className="card-arch px-5 pt-7 pb-6 sm:px-6">
              <h2 id="co-addr" className="flex items-center gap-2 text-lg font-bold">
                <Truck className="h-5 w-5 text-saffron" aria-hidden /> Delivery address
              </h2>
              <div className="mt-4">{picker.element}</div>
              <div className="mt-5">
                <label htmlFor="co-notes" className="label">
                  Delivery notes <span className="font-normal text-muted">(optional)</span>
                </label>
                <textarea
                  id="co-notes"
                  rows={3}
                  maxLength={500}
                  className="input"
                  placeholder="Landmark, gate code, preferred delivery time…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </section>
          </>
        )}
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="card-arch px-5 pt-7 pb-5">
          <p className="eyebrow">Order summary</p>
          <p className="mt-1 font-heading text-lg font-bold">{pooja.name}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">Items ({created ? 'as ordered' : totals.itemCount})</dt>
              <dd className="font-semibold">{formatINR(shown.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">Delivery</dt>
              <dd className="font-semibold">{shown.delivery > 0 ? formatINR(shown.delivery) : shown.subtotal > 0 ? <span className="text-success">Free</span> : '—'}</dd>
            </div>
            {shown.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>Discount</dt>
                <dd className="font-semibold">−{formatINR(shown.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-dashed border-gold/60 pt-2 text-base">
              <dt className="font-bold text-sandalwood">Total</dt>
              <dd className="font-bold text-vermilion">{formatINR(shown.total)}</dd>
            </div>
          </dl>
          {!created && shown.toFree > 0 && shown.subtotal > 0 && (
            <p className="mt-3 rounded-xl bg-sand/70 px-3 py-2 text-xs text-sandalwood">
              Add <strong>{formatINR(shown.toFree)}</strong> more for free delivery.
            </p>
          )}
          {error && (
            <Alert tone="error" className="mt-4">
              {error}
            </Alert>
          )}
          <button type="button" className="btn-primary mt-5 w-full" onClick={placeOrder} disabled={busy || razorpay.busy || (!created && totals.itemCount === 0)}>
            {busy ? (
              <Spinner label="Placing order…" />
            ) : (
              <>
                <IndianRupee className="h-4 w-4" aria-hidden /> {created ? `Pay ${formatINR(created.total_amount)}` : `Place order & pay ${formatINR(shown.total)}`}
              </>
            )}
          </button>
          <p className="mt-2 text-center text-xs text-muted">Prices are confirmed by Yagnika when the order is placed. Payments are processed securely by Razorpay.</p>
        </div>
      </aside>
    </div>
  );
}
