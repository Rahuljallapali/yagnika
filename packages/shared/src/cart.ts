import { localized, type Locale } from './i18n';
import type { CartLineInput, PlatformSettings, PoojaSamagri, SamagriItem, SamagriOrderStatus } from './types';

/** One line in a devotee's Samagri cart (client state). */
export interface CartLine {
  itemId: string;
  /** Name in the cart's locale */
  name: string;
  /** English name — useful as a subtitle when the locale is not English */
  nameEnglish?: string;
  nameHindi: string | null;
  category: string;
  packLabel: string;
  unitPrice: number;
  qty: number;
  /** Ticked = will be bought. Unticked lines stay visible so they can be re-added. */
  selected: boolean;
  /** Came from the pooja's checklist (vs. added by the devotee) */
  fromPooja: boolean;
  optional: boolean;
  /** Checklist hint, e.g. "1 kg", "21 pcs" */
  needed: string | null;
  /** Max packs that can be bought (stock on hand, capped at CART_MAX_QTY) */
  maxQty: number;
  /** Uploaded photo, if any (else render samagriImageSrc({ slug, category })) */
  imageUrl: string | null;
  slug: string;
}

export const CART_MAX_QTY = 99;

/** Packs a devotee can buy right now: stock on hand for tracked items, otherwise CART_MAX_QTY. */
export function samagriMaxQty(item: Pick<SamagriItem, 'track_stock' | 'stock_qty'>): number {
  return item.track_stock ? Math.max(0, Math.min(CART_MAX_QTY, item.stock_qty)) : CART_MAX_QTY;
}

/** Sold by Yagnika and in stock. */
export function samagriPurchasable(item: Pick<SamagriItem, 'is_available' | 'price' | 'track_stock' | 'stock_qty'>): boolean {
  return item.is_available && item.price > 0 && samagriMaxQty(item) > 0;
}

/** "Only N left" hint for tracked items running low (null when not worth showing). */
export function samagriStockHint(item: Pick<SamagriItem, 'track_stock' | 'stock_qty' | 'low_stock_at'>): number | null {
  return item.track_stock && item.stock_qty > 0 && item.stock_qty <= Math.max(item.low_stock_at, 0) ? item.stock_qty : null;
}

/** Builds the starting cart for a pooja: required items ticked, optional items unticked. */
export function cartFromPooja(rows: Array<PoojaSamagri & { samagri_items: SamagriItem }>, locale: Locale = 'en'): CartLine[] {
  return rows
    .filter((r) => samagriPurchasable(r.samagri_items))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => ({
      itemId: r.samagri_item_id,
      name: localized(r.samagri_items, 'name', locale),
      nameEnglish: r.samagri_items.name,
      nameHindi: r.samagri_items.name_hindi,
      category: r.samagri_items.category,
      packLabel: localized(r.samagri_items, 'pack_label', locale),
      unitPrice: r.samagri_items.price,
      qty: Math.max(1, Math.min(samagriMaxQty(r.samagri_items), r.default_qty)),
      selected: !r.is_optional,
      fromPooja: true,
      optional: r.is_optional,
      needed: r.quantity,
      maxQty: samagriMaxQty(r.samagri_items),
      imageUrl: r.samagri_items.image_url ?? null,
      slug: r.samagri_items.slug,
    }));
}

/** A catalog item added by the devotee. */
export function cartLineFromItem(item: SamagriItem, qty = 1, locale: Locale = 'en'): CartLine {
  return {
    itemId: item.id,
    name: localized(item, 'name', locale),
    nameEnglish: item.name,
    nameHindi: item.name_hindi,
    category: item.category,
    packLabel: localized(item, 'pack_label', locale),
    unitPrice: item.price,
    qty: Math.max(1, Math.min(samagriMaxQty(item), qty)),
    selected: true,
    fromPooja: false,
    optional: false,
    needed: null,
    maxQty: samagriMaxQty(item),
    imageUrl: item.image_url ?? null,
    slug: item.slug,
  };
}

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  deliveryFee: number;
  /** Offer discount on the items (₹) */
  discount: number;
  total: number;
  /** How much more to spend for free delivery (0 when already free) */
  toFreeDelivery: number;
}

/**
 * Cart totals. Mirrors `insert_samagri_order` in SQL — the server recomputes everything from its
 * own prices, so this is for display only. `withDelivery` = standalone home-delivery order.
 */
export function cartTotals(
  lines: CartLine[],
  settings: Pick<PlatformSettings, 'delivery_fee' | 'free_delivery_min'>,
  withDelivery: boolean,
  /** Offer discount in ₹ (from preview_samagri_offer); comes off the items, never the delivery fee */
  discount = 0,
): CartTotals {
  const chosen = lines.filter((l) => l.selected);
  const subtotal = chosen.reduce((n, l) => n + l.unitPrice * l.qty, 0);
  const deliveryFee = withDelivery && subtotal > 0 && subtotal < settings.free_delivery_min ? settings.delivery_fee : 0;
  const off = Math.max(0, Math.min(Math.floor(discount), subtotal));
  return {
    itemCount: chosen.reduce((n, l) => n + l.qty, 0),
    subtotal,
    deliveryFee,
    discount: off,
    total: subtotal + deliveryFee - off,
    toFreeDelivery: withDelivery && subtotal > 0 ? Math.max(0, settings.free_delivery_min - subtotal) : 0,
  };
}

/** Payload for the RPCs: only ticked lines. */
export function cartToInput(lines: CartLine[]): CartLineInput[] {
  return lines.filter((l) => l.selected).map((l) => ({ item_id: l.itemId, qty: l.qty }));
}

export const SAMAGRI_ORDER_FLOW: SamagriOrderStatus[] = ['PLACED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export const SAMAGRI_ORDER_STATUS_META: Record<SamagriOrderStatus, { label: string; hint: string }> = {
  PENDING_PAYMENT: { label: 'Awaiting payment', hint: 'Complete the payment to place your order.' },
  PLACED: { label: 'Order placed', hint: 'We are preparing your Samagri.' },
  PACKED: { label: 'Packed', hint: 'Your Samagri is packed and ready to dispatch.' },
  OUT_FOR_DELIVERY: { label: 'Out for delivery', hint: 'Your Samagri is on its way.' },
  DELIVERED: { label: 'Delivered', hint: 'Delivered. May your pooja be auspicious.' },
  CANCELLED: { label: 'Cancelled', hint: 'This order was cancelled.' },
};

export const devoteeCanCancelOrder = (s: SamagriOrderStatus) => s === 'PENDING_PAYMENT' || s === 'PLACED';
