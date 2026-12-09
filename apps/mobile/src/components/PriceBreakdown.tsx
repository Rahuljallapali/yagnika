import { formatINR, type Quote } from '@yagnika/shared';
import { View } from 'react-native';

import { Row } from './ui/Card';
import { Caption } from './ui/Text';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Live price breakdown driven by computeQuote (the server recomputes on booking) — commission
 * model: the online part confirms the booking, the rest of the Dakshina goes to the Pandit directly.
 */
export function PriceBreakdown({
  quote,
  commissionPercent,
  offerLabel,
  explain = true,
}: {
  quote: Quote;
  commissionPercent: number;
  offerLabel?: string | null;
  /** Show the two explanatory lines under the amounts */
  explain?: boolean;
}) {
  const { t, fmt } = useI18n();
  const p = t.price;
  const C = t.commission;
  return (
    <View>
      <Row label={p.dakshina} value={formatINR(quote.dakshina)} />
      <Row label={p.kit} value={quote.samagri ? formatINR(quote.samagri) : p.arrangedByYou} muted={!quote.samagri} />
      {quote.platformFee > 0 ? <Row label={p.platformFee} value={formatINR(quote.platformFee)} /> : null}
      {quote.discount > 0 ? (
        <Row label={offerLabel ? `${t.offers.discountLine} (${offerLabel})` : t.offers.discountLine} value={`−${formatINR(quote.discount)}`} tone="success" />
      ) : null}
      <View className="my-1.5 h-px bg-line" />
      <Row label={p.total} value={formatINR(quote.total)} strong />
      <Row label={C.payNow} value={formatINR(quote.payNow)} tone="accent" strong />
      {quote.payPanditDirect > 0 ? <Row label={C.payPandit} value={formatINR(quote.payPanditDirect)} /> : null}
      {explain ? (
        <View className="mt-2 gap-1 rounded-xl bg-sand px-3 py-2">
          <Caption className="text-[12px] text-sandalwood-soft">
            {fmt(C.explainNow, { amount: formatINR(quote.payNow), pct: commissionPercent })}
          </Caption>
          {quote.payPanditDirect > 0 ? (
            <Caption className="text-[12px] text-sandalwood-soft">{fmt(C.explainRest, { amount: formatINR(quote.payPanditDirect) })}</Caption>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
