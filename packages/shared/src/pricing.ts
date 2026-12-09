import type { PaymentOption, PlatformSettings, Pooja, SamagriOption } from './types';

export interface Quote {
  /** Full dakshina for the pooja (what the Pandit's service is worth) */
  dakshina: number;
  /** Samagri kit (paid online — Yagnika supplies it) */
  samagri: number;
  platformFee: number;
  /** Yagnika's commission: commission_percent of the dakshina (paid online at booking) */
  commission: number;
  /** Offer discount (Yagnika bears it; only reduces the online part) */
  discount: number;
  /** Everything the devotee pays in total */
  total: number;
  /** Paid online now to confirm the booking: commission + kit + fee − discount */
  payNow: number;
  /** Paid to the Pandit directly after the pooja (cash / UPI): dakshina − commission */
  payPanditDirect: number;
  /** @deprecated same as payNow (kept for older screens) */
  advance: number;
  /** @deprecated same as payNow */
  payableNow: number;
  /** @deprecated same as payPanditDirect */
  payableLater: number;
}

/**
 * Client-side quote for the commission booking model. MUST stay in sync with
 * `public.create_booking` in SQL — the server recomputes every amount and never trusts client totals.
 * `paymentOption` is ignored: every booking is confirmed by paying the online part.
 */
export function computeQuote(
  pooja: Pick<Pooja, 'base_dakshina' | 'samagri_kit_price'>,
  samagriOption: SamagriOption,
  _paymentOption: PaymentOption,
  settings: Pick<PlatformSettings, 'platform_fee' | 'commission_percent'>,
  /** Offer discount in ₹ (from preview_booking_offer) */
  discount = 0,
): Quote {
  const dakshina = pooja.base_dakshina;
  const samagri = samagriOption === 'KIT' ? pooja.samagri_kit_price : 0;
  const platformFee = settings.platform_fee;
  const commission = Math.ceil((dakshina * settings.commission_percent) / 100);
  const online = commission + samagri + platformFee;
  const off = Math.max(0, Math.min(Math.floor(discount), online));
  const payNow = online - off;
  const payPanditDirect = Math.max(0, dakshina - commission);
  return {
    dakshina,
    samagri,
    platformFee,
    commission,
    discount: off,
    total: dakshina + samagri + platformFee - off,
    payNow,
    payPanditDirect,
    advance: payNow,
    payableNow: payNow,
    payableLater: payPanditDirect,
  };
}

/** Rough arrival estimate for the live map (city traffic average). */
export function etaMinutes(distanceKm: number, speedKmh = 22): number {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return 0;
  return Math.max(1, Math.round((distanceKm / speedKmh) * 60));
}

const inrFormatter = (n: number) => {
  // Indian digit grouping (12,34,567) without relying on Intl locale data
  const neg = n < 0;
  const [int, dec] = Math.abs(n).toFixed(Number.isInteger(n) ? 0 : 2).split('.');
  const last3 = int.slice(-3);
  const rest = int.slice(0, -3);
  const grouped = rest ? `${rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${last3}` : last3;
  return `${neg ? '-' : ''}₹${grouped}${dec ? `.${dec}` : ''}`;
};

/** ₹12,34,567 */
export function formatINR(amount: number): string {
  return inrFormatter(amount);
}

export const TIP_PRESETS = [51, 101, 251, 501] as const;
export const TIP_MIN = 11;
export const TIP_MAX = 50000;
