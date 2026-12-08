import { formatINR, type Offer, type OfferScope } from '@yagnika/shared';

export type OfferState = 'LIVE' | 'SCHEDULED' | 'ENDED' | 'PAUSED' | 'USED_UP';

/** Where an offer can be used, relative to now. */
export function offerState(o: Pick<Offer, 'is_active' | 'starts_at' | 'ends_at' | 'usage_limit'>, uses: number, nowMs: number): OfferState {
  if (!o.is_active) return 'PAUSED';
  if (o.ends_at && Date.parse(o.ends_at) <= nowMs) return 'ENDED';
  if (o.usage_limit != null && uses >= o.usage_limit) return 'USED_UP';
  if (o.starts_at && Date.parse(o.starts_at) > nowMs) return 'SCHEDULED';
  return 'LIVE';
}

/** Live public offers usable in a context ('BOOKING' / 'SAMAGRI'; null = anywhere), optionally for one pooja. */
export function offersFor<T extends Pick<Offer, 'scope' | 'pooja_ids' | 'is_active' | 'is_public' | 'starts_at' | 'ends_at' | 'usage_limit'>>(
  offers: T[],
  context: Exclude<OfferScope, 'ANY'> | null,
  poojaId: string | null,
  nowMs: number,
): T[] {
  return offers.filter(
    (o) =>
      o.is_public &&
      offerState(o, 0, nowMs) === 'LIVE' &&
      (context === null || o.scope === 'ANY' || o.scope === context) &&
      (poojaId === null || o.pooja_ids.length === 0 || o.pooja_ids.includes(poojaId)),
  );
}

/** Columns the public offer cards need. */
export const PUBLIC_OFFER_SELECT =
  'id, code, title, description, translations, discount_type, discount_value, max_discount, scope, pooja_ids, item_ids, min_order_amount, first_order_only, auto_apply, is_public, is_active, starts_at, ends_at, usage_limit';

/** IST "YYYY-MM-DDTHH:mm" for a datetime-local input. */
export function toIstInput(iso: string | null): string {
  if (!iso) return '';
  return new Date(Date.parse(iso) + 5.5 * 3600e3).toISOString().slice(0, 16);
}

/** datetime-local value (read as IST) → ISO instant, or null. */
export function fromIstInput(v: string): string | null {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v) ? new Date(`${v}:00+05:30`).toISOString() : null;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const istShort = (iso: string) => {
  const d = new Date(Date.parse(iso) + 5.5 * 3600e3);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/**
 * Plain-English summary for the admin console, e.g.
 * "10% off pooja bookings, up to ₹300, min ₹1,000, until 15 Nov 2026, once per devotee".
 */
export function adminOfferSummary(
  o: Pick<
    Offer,
    'discount_type' | 'discount_value' | 'max_discount' | 'scope' | 'pooja_ids' | 'item_ids' | 'min_order_amount' | 'first_order_only' | 'auto_apply' | 'starts_at' | 'ends_at' | 'usage_limit' | 'per_user_limit' | 'code'
  >,
): string {
  if (!o.discount_value || o.discount_value <= 0) return 'Enter the discount to see a summary.';
  const what = o.discount_type === 'PERCENT' ? `${o.discount_value}% off` : `${formatINR(o.discount_value)} off`;
  const target = o.scope === 'BOOKING' ? 'pooja bookings' : o.scope === 'SAMAGRI' ? 'Samagri delivery orders' : 'pooja bookings and Samagri orders';
  const n = (count: number, word: string) => `${count} selected ${word}${count === 1 ? '' : 's'}`;
  const parts = [`${what} ${target}`];
  if (o.pooja_ids.length) parts.push(`for ${n(o.pooja_ids.length, 'pooja')} only`);
  if (o.item_ids.length && o.scope !== 'BOOKING') parts.push(`on ${n(o.item_ids.length, 'Samagri item')} only`);
  if (o.discount_type === 'PERCENT' && o.max_discount) parts.push(`up to ${formatINR(o.max_discount)}`);
  if (o.min_order_amount > 0) parts.push(`min ${formatINR(o.min_order_amount)}`);
  if (o.starts_at) parts.push(`from ${istShort(o.starts_at)}`);
  if (o.ends_at) parts.push(`until ${istShort(o.ends_at)}`);
  if (o.first_order_only) parts.push('first booking/order only');
  parts.push(o.per_user_limit === 1 ? 'once per devotee' : `${o.per_user_limit} times per devotee`);
  if (o.usage_limit) parts.push(`${o.usage_limit} uses in total`);
  parts.push(o.auto_apply ? (o.code ? `applied automatically (or with code ${o.code})` : 'applied automatically') : o.code ? `with code ${o.code}` : 'needs a code');
  return parts.join(', ');
}
