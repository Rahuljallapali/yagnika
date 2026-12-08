import { cartLineFromItem, samagriPurchasable, type CartLine, type Locale, type PoojaSamagri, type SamagriItem } from '@yagnika/shared';

type Row = PoojaSamagri & { samagri_items: SamagriItem };

/** PostgREST embed for order lines with everything OrderItemsTable shows (name, pack, picture). */
export const ORDER_ITEMS_EMBED = 'samagri_order_items(*, samagri_items(name, pack_label, translations, slug, category, image_url))';

/** PostgREST embed for a booking's pooja (name in every language + picture). */
export const POOJA_REF_EMBED = 'poojas(name, slug, deity, translations, image_url)';

/** What the checklist needs to show a thumbnail and the stock state of each item. */
export type ChecklistItemInfo = Pick<SamagriItem, 'slug' | 'category' | 'image_url' | 'is_available' | 'price' | 'track_stock' | 'stock_qty' | 'low_stock_at'>;

export function checklistInfo(rows: Row[]): Record<string, ChecklistItemInfo> {
  const out: Record<string, ChecklistItemInfo> = {};
  for (const r of rows) {
    const i = r.samagri_items;
    out[r.samagri_item_id] = {
      slug: i.slug,
      category: i.category,
      image_url: i.image_url ?? null,
      is_available: i.is_available,
      price: i.price,
      track_stock: i.track_stock,
      stock_qty: i.stock_qty,
      low_stock_at: i.low_stock_at,
    };
  }
  return out;
}

/**
 * Checklist items Yagnika normally sells but that are out of stock right now. They are left out of
 * the cart (cartFromPooja) and shown separately as "Out of stock" so nothing silently disappears.
 */
export function soldOutLines(rows: Row[], locale: Locale): CartLine[] {
  return rows
    .filter((r) => r.samagri_items.is_available && r.samagri_items.price > 0 && !samagriPurchasable(r.samagri_items))
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((r) => ({
      ...cartLineFromItem(r.samagri_items, 1, locale),
      selected: false,
      fromPooja: true,
      optional: r.is_optional,
      needed: r.quantity,
    }));
}
