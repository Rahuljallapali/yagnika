'use client';

import Link from 'next/link';
import { useMemo, useSyncExternalStore, type ReactNode } from 'react';
import { ArrowRight, CalendarHeart, ShoppingBasket, Truck, UserRoundCheck } from 'lucide-react';
import {
  cartTotals,
  computeQuote,
  formatINR,
  samagriCategoryLabel,
  samagriPurchasable,
  validBookingDate,
  type CartLine,
  type PlatformSettings,
  type Pooja,
  type SamagriGroup,
  type SamagriItem,
} from '@yagnika/shared';
import { usePoojaCart } from '@/lib/cart';
import type { ChecklistItemInfo } from '@/lib/samagri';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatPoojaDurationL } from '@/lib/i18n/format';
import { CartEditor } from '@/components/samagri/CartEditor';
import { SamagriImage } from '@/components/media/SamagriImage';
import { SamagriActions } from '@/components/pooja/SamagriActions';
import { PriceBreakdown } from '@/components/pooja/PriceBreakdown';
import { Ornament } from '@/components/brand/Ornament';

type PoojaInfo = Pick<Pooja, 'id' | 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes' | 'duration_max_minutes' | 'base_dakshina' | 'price_varies'>;
const noSubscribe = () => () => undefined;
/** ?date= from a festival / calendar link, read in the browser so the page itself stays cached. */
const readDateParam = () => validBookingDate(new URLSearchParams(window.location.search).get('date'));

type Settings = Pick<PlatformSettings, 'platform_fee' | 'commission_percent' | 'delivery_fee' | 'free_delivery_min'>;

export function PoojaDetailClient({
  pooja,
  groups,
  itemInfo,
  defaultCart,
  soldOut,
  catalog,
  settings,
  children,
}: {
  pooja: PoojaInfo;
  groups: SamagriGroup[];
  /** Picture + stock details of each checklist item, by samagri item id */
  itemInfo: Record<string, ChecklistItemInfo>;
  defaultCart: CartLine[];
  /** Checklist items that are sold but out of stock right now */
  soldOut: CartLine[];
  catalog: SamagriItem[];
  settings: Settings;
  children: ReactNode;
}) {
  const { locale, t, fmt } = useI18n();
  const cart = usePoojaCart(pooja.slug, defaultCart, catalog);
  // Items Yagnika doesn't sell (price 0): the devotee keeps them ready at home.
  const keepReady = groups.flatMap((g) => g.items.filter((i) => i.price <= 0));
  const totals = useMemo(() => cartTotals(cart.lines, settings, false), [cart.lines, settings]);
  const hasItems = totals.itemCount > 0;
  const quote = useMemo(
    () => computeQuote({ base_dakshina: pooja.base_dakshina, samagri_kit_price: totals.subtotal }, hasItems ? 'KIT' : 'SELF', 'ADVANCE', settings),
    [pooja.base_dakshina, totals.subtotal, hasItems, settings],
  );

  const date = useSyncExternalStore(noSubscribe, readDateParam, () => null);
  const dateQuery = date ? `&date=${date}` : '';
  const bookWithItems = `/user/book/${pooja.slug}?samagri=KIT${dateQuery}`;
  const bookSelf = `/user/book/${pooja.slug}?samagri=SELF${dateQuery}`;
  const buyOnly = `/user/samagri/checkout?pooja=${pooja.slug}`;
  const shopAvailable = catalog.length > 0;

  const actions = (
    <div className="space-y-2.5">
      {date && (
        <p className="flex items-start gap-2 rounded-xl border border-gold/50 bg-sand/70 px-3 py-2 text-sm font-semibold text-sandalwood">
          <CalendarHeart className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
          {fmt(t.calendar.bookingFor, { date: formatDateL(`${date}T12:00:00+05:30`, locale) })}
        </p>
      )}
      <Link
        href={bookWithItems}
        className="btn-primary w-full"
        aria-disabled={!hasItems}
        tabIndex={hasItems ? undefined : -1}
        onClick={(e) => !hasItems && e.preventDefault()}
      >
        <UserRoundCheck className="h-4 w-4" aria-hidden /> {t.pooja.bookWithItems}
      </Link>
      <Link href={buyOnly} className="btn-outline w-full" aria-disabled={!hasItems} tabIndex={hasItems ? undefined : -1} onClick={(e) => !hasItems && e.preventDefault()}>
        <Truck className="h-4 w-4" aria-hidden /> {t.pooja.buyOnly}
      </Link>
      <a href="#arrange-myself" className="btn-ghost w-full">
        <ShoppingBasket className="h-4 w-4" aria-hidden /> {t.pooja.arrangeMyself}
      </a>
      {!hasItems && <p className="text-center text-xs text-muted">{t.pooja.tickToContinue}</p>}
    </div>
  );

  return (
    <div className="mt-4 grid gap-8 pb-28 lg:grid-cols-[1fr_340px] lg:pb-0">
      <div className="min-w-0">
        {children}

        <Ornament />

        <section aria-labelledby="samagri">
          <p className="eyebrow">{t.pooja.samagriEyebrow}</p>
          <h2 id="samagri" className="mt-1 text-xl font-bold">
            {t.pooja.cartTitle}
          </h2>
          <p className="mt-1 text-sm text-sandalwood-soft">
            {t.pooja.cartIntro}
          </p>
          <div className="mt-4">
            {shopAvailable || defaultCart.length > 0 ? (
              <CartEditor
                lines={cart.lines}
                soldOut={soldOut}
                catalog={catalog}
                customised={cart.customised}
                onUpdate={cart.update}
                onAdd={cart.add}
                onRemove={cart.remove}
                onReset={cart.reset}
              />
            ) : (
              <p className="rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-sm text-muted">
                {t.pooja.notOrderable}
              </p>
            )}
          </div>
          {keepReady.length > 0 && (
            <p className="mt-4 rounded-xl bg-sand/60 px-4 py-3 text-sm text-sandalwood">
              <span className="font-semibold">{samagriCategoryLabel('Keep Ready at Home', locale)}:</span> {keepReady.map((i) => i.name).join(', ')}
            </p>
          )}
          <div className="card mt-4 p-4 lg:hidden">
            <p className="flex justify-between text-sm">
              <span className="text-sandalwood-soft">{fmt(t.pooja.itemsShort, { n: totals.itemCount })}</span>
              <span className="font-bold text-vermilion">{formatINR(totals.subtotal)}</span>
            </p>
            <div className="mt-3">{actions}</div>
          </div>
        </section>

        <section id="arrange-myself" aria-labelledby="self-h" className="mt-10 scroll-mt-24">
          <div className="surface p-5">
            <h2 id="self-h" className="text-lg font-bold">
              {t.pooja.selfTitle}
            </h2>
            <p className="mt-1 text-sm text-sandalwood-soft">{t.pooja.selfText}</p>
            <SamagriActions pooja={pooja} groups={groups} className="mt-3" />
            <div className="mt-2 space-y-4">
              {groups.map((g) => (
                <div key={g.category}>
                  <h3 className="font-heading text-xs font-bold tracking-widest text-saffron-dark uppercase">{g.label}</h3>
                  <ul className="mt-1 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
                    {g.items.map((i) => {
                      const info = itemInfo[i.id];
                      const soldOutNow = !!info && info.is_available && info.price > 0 && !samagriPurchasable(info);
                      return (
                        <li key={i.id} className="flex items-center justify-between gap-2 border-b border-dashed border-line py-1.5">
                          <span className="flex min-w-0 items-center gap-2.5">
                            {info && <SamagriImage item={info} alt="" size={36} className="!rounded-lg" />}
                            <span className="min-w-0">
                              {i.name}
                              {locale !== 'en' && i.nameEnglish !== i.name && (
                                <span lang="en" className="ml-1 text-xs text-muted">
                                  ({i.nameEnglish})
                                </span>
                              )}
                              {i.optional && <span className="ml-1 text-xs text-muted">({t.common.optional})</span>}
                              {i.price <= 0 && <span className="badge ml-1.5 bg-sand text-gold-deep">{t.pooja.keepReady}</span>}
                              {soldOutNow && <span className="badge ml-1.5 bg-stone-100 text-muted ring-1 ring-stone-300">{t.stock.outOfStock}</span>}
                            </span>
                          </span>
                          <span className="shrink-0 font-semibold text-sandalwood">{i.quantity}</span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
            <Link href={bookSelf} className="btn-outline mt-4">
              {t.pooja.bookSelf} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </section>
      </div>

      {/* Desktop sticky summary */}
      <aside className="hidden lg:block">
        <div className="card-arch sticky top-24 px-5 pt-7 pb-5">
          <p className="eyebrow">{t.pooja.yourCart}</p>
          <p className="mt-1 font-heading text-lg font-bold">{pooja.name}</p>
          <p className="text-sm text-muted">{formatPoojaDurationL(pooja, locale)}</p>
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">{t.pooja.samagriItems}</dt>
              <dd className="font-semibold">{totals.itemCount}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-sandalwood-soft">{t.pooja.samagriSubtotal}</dt>
              <dd className="font-semibold">{formatINR(totals.subtotal)}</dd>
            </div>
          </dl>
          <div className="mt-4 border-t border-dashed border-line pt-3">
            <p className="text-xs font-semibold tracking-wider text-gold-deep uppercase">{t.pooja.withPandit}</p>
            <PriceBreakdown quote={quote} commissionPercent={settings.commission_percent} showPayment className="mt-2" />
          </div>
          <div className="mt-5">{actions}</div>
        </div>
      </aside>

      {/* Mobile sticky bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-parchment/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted">{fmt(t.pooja.itemsShort, { n: totals.itemCount })}</p>
            <p className="text-lg font-bold text-vermilion">{formatINR(totals.subtotal)}</p>
          </div>
          <div className="flex gap-2">
            <Link href={buyOnly} className="btn-outline btn-sm" aria-disabled={!hasItems} onClick={(e) => !hasItems && e.preventDefault()}>
              <Truck className="h-4 w-4" aria-hidden /> {t.pooja.buy}
            </Link>
            <Link href={hasItems ? bookWithItems : bookSelf} className="btn-primary btn-sm">
              {t.pooja.bookPandit}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
