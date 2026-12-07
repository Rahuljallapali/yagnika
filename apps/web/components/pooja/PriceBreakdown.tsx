import { formatINR, type Quote } from '@yagnika/shared';
import { cn } from '@/lib/utils';

export function PriceBreakdown({ quote, showPayment = false, className }: { quote: Quote; showPayment?: boolean; className?: string }) {
  return (
    <dl className={cn('space-y-2 text-sm', className)}>
      <div className="flex justify-between">
        <dt className="text-sandalwood-soft">Dakshina</dt>
        <dd className="font-semibold">{formatINR(quote.dakshina)}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-sandalwood-soft">Samagri Kit</dt>
        <dd className="font-semibold">{quote.samagri > 0 ? formatINR(quote.samagri) : 'Arranged by you'}</dd>
      </div>
      <div className="flex justify-between">
        <dt className="text-sandalwood-soft">Platform fee</dt>
        <dd className="font-semibold">{formatINR(quote.platformFee)}</dd>
      </div>
      <div className="flex justify-between border-t border-dashed border-gold/60 pt-2 text-base">
        <dt className="font-bold text-sandalwood">Total</dt>
        <dd className="font-bold text-vermilion">{formatINR(quote.total)}</dd>
      </div>
      {showPayment && (
        <>
          <div className="flex justify-between">
            <dt className="text-sandalwood-soft">Pay now</dt>
            <dd className="font-semibold text-saffron-dark">{formatINR(quote.payableNow)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-sandalwood-soft">Pay after pooja</dt>
            <dd className="font-semibold">{formatINR(quote.payableLater)}</dd>
          </div>
        </>
      )}
    </dl>
  );
}
