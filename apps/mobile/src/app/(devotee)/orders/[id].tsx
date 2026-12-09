import { devoteeCanCancelOrder, formatINR, localized, type SamagriOrder } from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { FileText, IndianRupee, MapPin, RotateCcw, XCircle } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { PaymentSheet } from '@/components/PaymentSheet';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/UpiStatus';
import { RefundStatus } from '@/components/RefundStatus';
import { OrderItemsList, OrderStatusBadge, OrderStatusStepper, OrderTotals } from '@/components/samagri/OrderParts';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { ContactSupportButton } from '@/components/support/Support';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { usePayment } from '@/hooks/usePayment';
import { useRealtime } from '@/hooks/useRealtime';
import { useReceipt } from '@/hooks/useReceipt';
import { formatDateTimeL } from '@/i18n/format';
import { cancelSamagriOrder, fetchOrder, fetchRefunds } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export default function OrderDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, fmt, locale } = useI18n();
  const o = t.orders;
  const payment = usePayment();
  const receipt = useReceipt();
  const order = useAsync(() => fetchOrder(id), [id]);
  const d = order.data ?? null;
  const paidThenCancelled = d?.status === 'CANCELLED' && d.payment_status === 'PAID';
  const refunds = useAsync(() => fetchRefunds({ orderIds: [id] }), [id, d?.status, d?.refunded_at], !!paidThenCancelled);
  const upi = useUpiStatus({ purpose: 'SAMAGRI_ORDER', orderId: id }, d?.status);

  useRealtime(`samagri-order:${id}`, [{ table: 'samagri_orders', event: 'UPDATE', filter: `id=eq.${id}` }], (payload) =>
    order.setData((prev) => (prev ? { ...prev, ...(payload.new as Partial<SamagriOrder>) } : (prev ?? null))),
  );

  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const header = <AppHeader title={d?.order_code ?? o.samagriOrder} subtitle={o.eyebrow} fallback="/orders" />;
  if (order.loading)
    return (
      <Screen header={header}>
        <LoadingView />
      </Screen>
    );
  if (order.error || !d)
    return (
      <Screen header={header}>
        <ErrorView message={order.error ?? t.common.somethingWrong} onRetry={() => void order.reload()} />
      </Screen>
    );

  const isDelivery = d.fulfilment === 'DELIVERY';
  const poojaName = d.poojas ? localized(d.poojas, 'name', locale) : null;

  const cancel = async () => {
    setCancelling(true);
    setError(null);
    try {
      await cancelSamagriOrder(d.id, reason.trim() || null);
      haptic.warning();
      setCancelOpen(false);
      await order.reload({ silent: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Screen header={header} refreshing={order.refreshing} onRefresh={() => void order.reload()}>
      <Text className="font-heading text-xl text-sandalwood">{poojaName ? fmt(o.samagriFor, { name: poojaName }) : o.samagriOrder}</Text>
      <Caption className="mb-4">
        {fmt(o.ordered, { date: formatDateTimeL(d.created_at, locale) })} · {isDelivery ? o.homeDelivery : o.broughtByPandit}
      </Caption>

      <TempleArchCard style={{ marginBottom: 16 }}>
        <OrderStatusStepper order={d} />
        {d.status === 'PENDING_PAYMENT' && isDelivery ? (
          <View className="mt-4">
            {upi.pending ? (
              <UpiStatusNote status={upi} kind="order" className="" />
            ) : (
              <>
                <Banner tone="warn">
                  <Text className="font-body-bold text-[13px] text-sandalwood">{o.paymentPending}</Text>
                  <BannerText tone="warn">{fmt(o.paymentPendingText, { amount: formatINR(d.total_amount) })}</BannerText>
                </Banner>
                {upi.rejected ? <UpiStatusNote status={upi} kind="order" /> : null}
                <Button
                  title={fmt(o.payNow, { amount: formatINR(d.total_amount) })}
                  icon={IndianRupee}
                  loading={payment.busy}
                  onPress={() => void payment.pay({ purpose: 'SAMAGRI_ORDER', orderId: d.id })}
                />
              </>
            )}
          </View>
        ) : null}
        {paidThenCancelled ? <RefundStatus refunds={refunds.data ?? []} owed={d.total_amount} /> : null}
        {!isDelivery && d.booking_id ? (
          <View className="mt-4">
            <Caption className="text-[13px]">{o.followsBooking}</Caption>
            <Button title={o.viewBooking} variant="ghost" size="sm" block={false} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: d.booking_id! } })} />
          </View>
        ) : null}
      </TempleArchCard>

      {error ? (
        <Banner tone="error">
          <BannerText tone="error">{error}</BannerText>
        </Banner>
      ) : null}

      <Card className="mb-4">
        <Overline className="mb-1">{o.items}</Overline>
        <OrderItemsList items={d.samagri_order_items} />
      </Card>

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center justify-between">
          <Overline>{o.payment}</Overline>
          <OrderStatusBadge status={d.status} />
        </View>
        <OrderTotals order={d} />
        <Caption className="mt-2">
          {d.payment_status === 'PAID'
            ? `${d.paid_at ? fmt(o.paidOn, { date: formatDateTimeL(d.paid_at, locale) }) : o.paid}${d.refunded_at ? ` · ${o.refunded}` : ''}`
            : isDelivery
              ? o.notPaid
              : o.paidWithBooking}
        </Caption>
        {d.payment_status === 'PAID' || d.status === 'CANCELLED' ? (
          <Button title={t.history.receipt} icon={FileText} variant="ghost" size="sm" className="mt-2" loading={receipt.busyId === d.id} onPress={() => void receipt.order(d.id)} />
        ) : null}
      </Card>

      {isDelivery && d.address_line ? (
        <Card className="mb-4">
          <View className="flex-row items-center gap-2">
            <MapPin size={16} color={colors.saffron} />
            <Overline>{o.deliveryAddress}</Overline>
          </View>
          <Text className="mt-2 font-body-bold text-[14px] text-sandalwood">{d.contact_name}</Text>
          {d.contact_phone ? <Caption>+91 {d.contact_phone}</Caption> : null}
          <Body className="mt-1 text-[14px]">
            {d.address_line}, {d.locality}, {d.city} – {d.pincode}
          </Body>
          {d.notes ? <Caption className="mt-2">{fmt(o.notes, { notes: d.notes })}</Caption> : null}
        </Card>
      ) : null}

      {isDelivery && devoteeCanCancelOrder(d.status) ? <Button title={o.cancel} icon={XCircle} variant="danger" onPress={() => setCancelOpen(true)} /> : null}
      {d.poojas ? (
        <Button
          title={fmt(o.orderAgain, { name: poojaName ?? '' })}
          icon={RotateCcw}
          variant="ghost"
          className="mt-2"
          onPress={() => router.push({ pathname: '/pooja/[slug]', params: { slug: d.poojas!.slug } })}
        />
      ) : null}
      <ContactSupportButton orderId={d.id} code={d.order_code} />

      <Sheet visible={cancelOpen} onClose={() => setCancelOpen(false)} title={o.cancelTitle}>
        <Body className="mb-3 text-center text-sandalwood-soft">{d.payment_status === 'PAID' ? o.refundWillBe : o.noPaymentTaken}</Body>
        <Field label={`${o.reason} ${t.common.optionalParen}`} value={reason} onChangeText={setReason} multiline maxLength={500} />
        <Button title={cancelling ? o.cancelling : o.cancel} variant="secondary" loading={cancelling} onPress={() => void cancel()} />
        <Button title={o.keep} variant="ghost" className="mt-2" onPress={() => setCancelOpen(false)} />
      </Sheet>

      <PaymentSheet
        payment={payment}
        onClose={() => {
          payment.close();
          upi.reload();
          void order.reload({ silent: true });
        }}
        successLabel={t.common.done}
      />
    </Screen>
  );
}
