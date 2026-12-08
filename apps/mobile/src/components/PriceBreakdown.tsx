import { formatINR, type PaymentOption, type Quote } from '@yagnika/shared';
import { View } from 'react-native';

import { Row } from './ui/Card';
import { useI18n } from '@/providers/I18nProvider';

/** Live price breakdown driven by computeQuote (the server recomputes on booking). */
export function PriceBreakdown({ quote, paymentOption, offerLabel }: { quote: Quote; paymentOption?: PaymentOption; offerLabel?: string | null }) {
  const { t } = useI18n();
  const p = t.price;
  return (
    <View>
      <Row label={p.dakshina} value={formatINR(quote.dakshina)} />
      <Row label={p.kit} value={quote.samagri ? formatINR(quote.samagri) : p.arrangedByYou} muted={!quote.samagri} />
      <Row label={p.platformFee} value={formatINR(quote.platformFee)} />
      {quote.discount > 0 ? (
        <Row label={offerLabel ? `${t.offers.discountLine} (${offerLabel})` : t.offers.discountLine} value={`−${formatINR(quote.discount)}`} tone="success" />
      ) : null}
      <View className="my-1.5 h-px bg-line" />
      <Row label={p.total} value={formatINR(quote.total)} strong />
      {quote.total > 0 && paymentOption === 'ADVANCE' ? (
        <>
          <Row label={p.payNow} value={formatINR(quote.payableNow)} tone="accent" />
          <Row label={p.payAfter} value={formatINR(quote.payableLater)} muted />
        </>
      ) : quote.total > 0 && paymentOption === 'PAY_AFTER' ? (
        <Row label={p.payAfter} value={formatINR(quote.total)} muted />
      ) : null}
    </View>
  );
}
