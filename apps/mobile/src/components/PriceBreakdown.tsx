import { formatINR, type PaymentOption, type Quote } from '@yagnika/shared';
import { View } from 'react-native';

import { Row } from './ui/Card';

/** Live price breakdown driven by computeQuote (the server recomputes on booking). */
export function PriceBreakdown({ quote, paymentOption }: { quote: Quote; paymentOption?: PaymentOption }) {
  return (
    <View>
      <Row label="Pandit Dakshina" value={formatINR(quote.dakshina)} />
      <Row label="Samagri Kit" value={quote.samagri ? formatINR(quote.samagri) : 'You arrange'} muted={!quote.samagri} />
      <Row label="Platform & service fee" value={formatINR(quote.platformFee)} />
      <View className="my-1.5 h-px bg-line" />
      <Row label="Total" value={formatINR(quote.total)} strong />
      {paymentOption === 'ADVANCE' ? (
        <>
          <Row label="Pay now (advance)" value={formatINR(quote.payableNow)} />
          <Row label="Pay after the pooja" value={formatINR(quote.payableLater)} muted />
        </>
      ) : paymentOption === 'PAY_AFTER' ? (
        <Row label="Pay after the pooja (online or cash)" value={formatINR(quote.total)} muted />
      ) : null}
    </View>
  );
}
