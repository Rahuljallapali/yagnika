'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useMemo, useState } from 'react';
import { IndianRupee, PackageCheck, Truck } from 'lucide-react';
import {
  cartToInput,
  cartTotals,
  formatINR,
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
import { usePayment } from '@/components/payments/usePayment';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { useOfferPreview } from '@/lib/useOfferPreview';
import { LegalAgree } from '@/components/legal/LegalAgree';
import { OfferCodeBox } from '@/components/offers/OfferCodeBox';
import { OfferCards, type PublicOffer } from '@/components/offers/OfferCards';

type Settings = Pick<PlatformSettings, 'delivery_fee' | 'free_delivery_min'>;

export function CheckoutClient({
  userId,
  pooja,
  defaultCart,
  soldOut,
  catalog,
  settings,
  addresses,
  defaults,
  offers,
}: {
  userId: string;
  pooja: { id: string; slug: string; name: string };
  defaultCart: CartLine[];
  /** Checklist items that are sold but out of stock right now */
  soldOut: CartLine[];
  catalog: SamagriItem[];
  settings: Settings;
  addresses: Address[];
  defaults: { name: string; phone: string };
  /** Live public offers usable on this Samagri order */
  offers: PublicOffer[];
}) {
  const router = useRouter();
  const { t, fmt, err: errText } = useI18n();
  const c = t.checkout;
  const cart = usePoojaCart(pooja.slug, defaultCart, catalog);
  const items = useMemo(() => cartToInput(cart.lines), [cart.lines]);
  const runOffer = useCallback(
    (code: string | null) => createClient().rpc('preview_samagri_offer', { p_items: items, p_pooja_id: pooja.id, p_coupon_code: code }),
    [items, pooja.id],
  );
  const offer = useOfferPreview(runOffer, JSON.stringify(items), items.length > 0);
  const totals = useMemo(() => cartTotals(cart.lines, settings, true, offer.discount), [cart.lines, settings, offer.discount]);
  const picker = useAddressPicker({ userId, initial: addresses, defaults, phoneHint: t.privacy.contactHintDelivery });
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<SamagriOrder | null>(null);

  const razorpay = usePayment({
    onUpiSubmitted: () => created && router.push(`/user/orders/${created.id}`),
    onCaptured: () => created && window.setTimeout(() => router.push(`/user/orders/${created.id}`), 1200),
    onClosed: () => created && router.push(`/user/orders/${created.id}`),
  });

  async function placeOrder() {
    setError(null);
    if (created) {
      void razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: created.id }, { amount: created.total_amount, note: created.order_code });
      return;
    }
    if (totals.itemCount === 0) return setError(c.selectItem);
    const problem = picker.validate();
    if (problem || !picker.address) return setError(problem ?? c.addAddress);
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
      // null = the server applies the best automatic offer itself
      p_coupon_code: offer.code,
    });
    setBusy(false);
    if (rpcError && /OUT_OF_STOCK|ITEM_UNAVAILABLE/.test(rpcError.message ?? '')) {
      // Stock moved since the page loaded: reload the catalog (the cart re-caps itself to what is
      // available) and let the devotee review the items before trying again.
      router.refresh();
      setError(t.stock.cartAdjusted);
      document.getElementById('co-items')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }
    if (rpcError || !data) return setError(rpcError ? errText(rpcError) : c.failed);
    const order = data as SamagriOrder;
    setCreated(order);
    clearStoredCart(pooja.slug);
    // Fully covered by an offer: the order is already placed and paid — no payment to start.
    if (order.total_amount === 0 || order.payment_status === 'PAID') {
      router.push(`/user/orders/${order.id}`);
      return;
    }
    void razorpay.pay({ purpose: 'SAMAGRI_ORDER', order_id: order.id }, { amount: order.total_amount, note: order.order_code });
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
          <Alert tone="success" title={fmt(c.created, { code: created.order_code })}>
            {c.createdText}
          </Alert>
        ) : (
          <>
            <section aria-labelledby="co-items" className="card-arch px-5 pt-7 pb-6 sm:px-6">
              <h2 id="co-items" className="flex items-center gap-2 text-lg font-bold">
                <PackageCheck className="h-5 w-5 text-saffron" aria-hidden /> {c.items}
              </h2>
              <div className="mt-4">
                <CartEditor
                  idPrefix="checkout-cart"
                  lines={cart.lines}
                  soldOut={soldOut}
                  catalog={catalog}
                  customised={cart.customised}
                  onUpdate={cart.update}
                  onAdd={cart.add}
                  onRemove={cart.remove}
                  onReset={cart.reset}
                />
              </div>
            </section>

            <section aria-label={t.offers.codeLabel} className="space-y-4">
              <OfferCodeBox
                idPrefix="checkout-offer"
                code={offer.code}
                preview={offer.preview}
                error={offer.error}
                busy={offer.busy}
                onApply={offer.apply}
                onRemove={offer.remove}
              />
              {!offer.code && offers.length > 0 && (
                <OfferCards offers={offers} onApply={(code) => void offer.apply(code)} appliedCode={offer.preview?.code ?? null} compact={offers.length === 1} />
              )}
            </section>

            <section aria-labelledby="co-addr" className="card-arch px-5 pt-7 pb-6 sm:px-6">
              <h2 id="co-addr" className="flex items-center gap-2 text-lg font-bold">
                <Truck className="h-5 w-5 text-saffron" aria-hidden /> {c.address}
              </h2>
              <div className="mt-4">{picker.element}</div>
              <div className="mt-5">
                <label htmlFor="co-notes" className="label">
                  {c.notes} <span className="font-normal text-muted">{t.common.optionalParen}</span>
                </label>
                <textarea
                  id="co-notes"
                  rows={3}
                  maxLength={500}
                  className="input"
                  placeholder={c.notesPlaceholder}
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
          <p className="eyebrow">{c.summary}</p>
          <p className="mt-1 font-heading text-lg font-bold">{pooja.name}</p>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">{created ? c.itemsAsOrdered : fmt(c.itemsLine, { n: totals.itemCount })}</dt>
              <dd className="font-semibold">{formatINR(shown.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">{c.delivery}</dt>
              <dd className="font-semibold">{shown.delivery > 0 ? formatINR(shown.delivery) : shown.subtotal > 0 ? <span className="text-success">{t.common.free}</span> : '—'}</dd>
            </div>
            {shown.discount > 0 && (
              <div className="flex justify-between text-success">
                <dt>
                  {t.offers.discountLine}
                  {(created?.coupon_code ?? offer.preview?.code) && <span className="ml-1 font-mono text-xs font-semibold">({created?.coupon_code ?? offer.preview?.code})</span>}
                </dt>
                <dd className="font-semibold">−{formatINR(shown.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-dashed border-gold/60 pt-2 text-base">
              <dt className="font-bold text-sandalwood">{t.common.total}</dt>
              <dd className="font-bold text-vermilion">{formatINR(shown.total)}</dd>
            </div>
          </dl>
          {!created && shown.toFree > 0 && shown.subtotal > 0 && (
            <p className="mt-3 rounded-xl bg-sand/70 px-3 py-2 text-xs text-sandalwood">
              {fmt(c.toFree, { amount: formatINR(shown.toFree) })}
            </p>
          )}
          {error && (
            <Alert tone="error" className="mt-4">
              {error}
            </Alert>
          )}
          <button type="button" className="btn-primary mt-5 w-full" onClick={placeOrder} disabled={busy || razorpay.busy || (!created && totals.itemCount === 0)}>
            {busy ? (
              <Spinner label={c.placing} />
            ) : (
              <>
                <IndianRupee className="h-4 w-4" aria-hidden />{' '}
                {created
                  ? fmt(c.pay, { amount: formatINR(created.total_amount) })
                  : shown.total === 0 && shown.subtotal > 0
                    ? t.offers.placeFree
                    : fmt(c.placeAndPay, { amount: formatINR(shown.total) })}
              </>
            )}
          </button>
          {!created && shown.total === 0 && shown.subtotal > 0 && <p className="mt-2 rounded-xl bg-green-50 px-3 py-2 text-xs text-green-900">{t.offers.free}</p>}
          <p className="mt-2 text-center text-xs text-muted">{c.note}</p>
          <LegalAgree className="mt-2 text-center" />
        </div>
      </aside>
    </div>
  );
}
