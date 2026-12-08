import type { SamagriItem } from '@yagnika/shared';

/** PostgREST select for samagri_stock_movements with the item, linked order and who did it. */
export const MOVEMENT_SELECT =
  '*, samagri_items(name, slug, category, image_url), samagri_orders(id, order_code, booking_id), actor:profiles!samagri_stock_movements_actor_id_fkey(full_name, email)';

export type StockState = 'untracked' | 'oversold' | 'out' | 'low' | 'ok';

export function stockState(i: Pick<SamagriItem, 'track_stock' | 'stock_qty' | 'low_stock_at'>): StockState {
  if (!i.track_stock) return 'untracked';
  if (i.stock_qty < 0) return 'oversold';
  if (i.stock_qty === 0) return 'out';
  if (i.stock_qty <= i.low_stock_at) return 'low';
  return 'ok';
}
