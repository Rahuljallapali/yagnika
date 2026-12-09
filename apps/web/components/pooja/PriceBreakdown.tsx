'use client';

import { formatINR, type Quote } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/**
 * Price summary for the commission model: Dakshina, kit, (fee), offer, total — and, with
 * `showPayment`, what is paid online now vs. what goes to the Pandit directly after the pooja.
 */
export function PriceBreakdown({
  quote,
  commissionPercent,
  showPayment = false,
  offerLabel,
  className,
}: {
  quote: Quote;
  commissionPercent: number;
  showPayment?: boolean;
  /** Code or title of the applied offer, shown with the discount line */
  offerLabel?: string | null;
  className?: string;
}) {
  const { t, fmt } = useI18n();
  const p = t.price;
  const C = t.commission;
  const nowSub =
    fmt(quote.samagri > 0 ? C.payNowKit : C.payNowNoKit, { pct: commissionPercent }) + (quote.discount > 0 ? C.minusOffer : '');
  return (
    <div className={cn('space-y-3', className)}>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-sandalwood-soft">{p.dakshina}</dt>
          <dd className="font-semibold">{formatINR(quote.dakshina)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-sandalwood-soft">{p.kit}</dt>
          <dd className="text-right font-semibold">{quote.samagri > 0 ? formatINR(quote.samagri) : p.arrangedByYou}</dd>
        </div>
        {quote.platformFee > 0 && (
          <div className="flex justify-between gap-3">
            <dt className="text-sandalwood-soft">{p.platformFee}</dt>
            <dd className="font-semibold">{formatINR(quote.platformFee)}</dd>
          </div>
        )}
        {quote.discount > 0 && (
          <div className="flex justify-between gap-3 text-success">
            <dt>
              {t.offers.discountLine}
              {offerLabel ? <span className="ml-1 font-mono text-xs font-semibold">({offerLabel})</span> : null}
            </dt>
            <dd className="font-semibold">−{formatINR(quote.discount)}</dd>
          </div>
        )}
        <div className="flex justify-between gap-3 border-t border-dashed border-gold/60 pt-2 text-base">
          <dt className="font-bold text-sandalwood">{p.total}</dt>
          <dd className="font-bold text-vermilion">{formatINR(quote.total)}</dd>
        </div>
      </dl>
      {showPayment && (
        <dl className="space-y-2 rounded-xl border border-gold/50 bg-sand/60 p-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <dt>
              <span className="block font-bold text-sandalwood">{C.payNowTitle}</span>
              <span className="block text-xs text-sandalwood-soft">{nowSub}</span>
            </dt>
            <dd className="text-base font-bold text-saffron-dark" data-testid="pay-now">
              {formatINR(quote.payNow)}
            </dd>
          </div>
          <div className="flex items-start justify-between gap-3 border-t border-dashed border-line pt-2">
            <dt>
              <span className="block font-semibold text-sandalwood">{C.payPandit}</span>
              <span className="block text-xs text-sandalwood-soft">{C.payPanditSub}</span>
            </dt>
            <dd className="text-base font-bold text-sandalwood" data-testid="pay-pandit">
              {formatINR(quote.payPanditDirect)}
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}
