import { cartLineFromItem, samagriPurchasable, type CartLine, type Locale } from '@yagnika/shared';

import type { SamagriRow } from './api';

/**
 * Checklist items Yagnika normally sells but that are out of stock right now. They are left out of
 * the cart (cartFromPooja) and shown separately as "Out of stock" so nothing silently disappears.
 */
export function soldOutLines(rows: SamagriRow[], locale: Locale): CartLine[] {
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
