'use client';

import { formatINR, type Quote } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

export function PriceBreakdown({ quote, showPayment = false, className }: { quote: Quote; showPayment?: boolean; className?: string }) {
  const { t } = useI18n();
  const p = t.price;
  return (
    <dl className={cn('space-y-2 text-sm', className)}>
      <div className="flex justify-between gap-3">
        <dt className="text-sandalwood-soft">{p.dakshina}</dt>
        <dd className="font-semibold">{formatINR(quote.dakshina)}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-sandalwood-soft">{p.kit}</dt>
        <dd className="text-right font-semibold">{quote.samagri > 0 ? formatINR(quote.samagri) : p.arrangedByYou}</dd>
      </div>
      <div className="flex justify-between gap-3">
        <dt className="text-sandalwood-soft">{p.platformFee}</dt>
        <dd className="font-semibold">{formatINR(quote.platformFee)}</dd>
      </div>
      <div className="flex justify-between gap-3 border-t border-dashed border-gold/60 pt-2 text-base">
        <dt className="font-bold text-sandalwood">{p.total}</dt>
        <dd className="font-bold text-vermilion">{formatINR(quote.total)}</dd>
      </div>
      {showPayment && (
        <>
          <div className="flex justify-between gap-3">
            <dt className="text-sandalwood-soft">{p.payNow}</dt>
            <dd className="font-semibold text-saffron-dark">{formatINR(quote.payableNow)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-sandalwood-soft">{p.payAfter}</dt>
            <dd className="font-semibold">{formatINR(quote.payableLater)}</dd>
          </div>
        </>
      )}
    </dl>
  );
}
