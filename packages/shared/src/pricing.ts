import type { PaymentOption, PlatformSettings, Pooja, SamagriOption } from './types';

export interface Quote {
  dakshina: number;
  samagri: number;
  platformFee: number;
  total: number;
  advance: number;
  payableNow: number;
  payableLater: number;
}

/**
 * Client-side quote. MUST stay in sync with `public.create_booking` in SQL — the server
 * recomputes every amount and never trusts client totals.
 */
export function computeQuote(
  pooja: Pick<Pooja, 'base_dakshina' | 'samagri_kit_price'>,
  samagriOption: SamagriOption,
  paymentOption: PaymentOption,
  settings: Pick<PlatformSettings, 'platform_fee' | 'advance_percent' | 'min_advance'>,
): Quote {
  const dakshina = pooja.base_dakshina;
  const samagri = samagriOption === 'KIT' ? pooja.samagri_kit_price : 0;
  const platformFee = settings.platform_fee;
  const total = dakshina + samagri + platformFee;
  const advance =
    paymentOption === 'ADVANCE'
      ? Math.min(total, Math.max(settings.min_advance, Math.ceil((total * settings.advance_percent) / 100)))
      : 0;
  return {
    dakshina,
    samagri,
    platformFee,
    total,
    advance,
    payableNow: advance,
    payableLater: total - advance,
  };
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
