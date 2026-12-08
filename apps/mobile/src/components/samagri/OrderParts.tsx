import {
  formatINR,
  formatTimeIST,
  localized,
  SAMAGRI_ORDER_FLOW,
  SAMAGRI_ORDER_STATUS_META_I18N,
  type SamagriOrder,
  type SamagriOrderStatus,
} from '@yagnika/shared';
import { Check, PackageCheck, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Diya } from '../brand/Diya';
import { SamagriImage } from '../media/PoojaImage';
import { Text } from '../ui/AppText';
import { Badge, Card, Row, type BadgeTone } from '../ui/Card';
import { useRealtime } from '@/hooks/useRealtime';
import { formatDateTimeL } from '@/i18n/format';
import type { OrderItemRow, OrderWithItems } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export function orderTone(s: SamagriOrderStatus): BadgeTone {
  if (s === 'PENDING_PAYMENT') return 'gold';
  if (s === 'OUT_FOR_DELIVERY') return 'vermilion';
  if (s === 'DELIVERED') return 'success';
  if (s === 'CANCELLED') return 'muted';
  return 'saffron';
}

export function OrderStatusBadge({ status }: { status: SamagriOrderStatus }) {
  const { locale } = useI18n();
  return <Badge label={SAMAGRI_ORDER_STATUS_META_I18N[locale][status].label} tone={orderTone(status)} />;
}

function stamp(o: SamagriOrder, s: SamagriOrderStatus): string | null {
  const v = {
    PENDING_PAYMENT: o.created_at,
    PLACED: o.paid_at ?? (o.fulfilment === 'WITH_PRIEST' || o.payment_status === 'PAID' ? o.created_at : null),
    PACKED: o.packed_at,
    OUT_FOR_DELIVERY: o.shipped_at,
    DELIVERED: o.delivered_at,
    CANCELLED: o.cancelled_at,
  }[s];
  return v ? formatTimeIST(v) : null;
}

/** Order lifecycle over SAMAGRI_ORDER_FLOW with a lit diya on the live stage. */
export function OrderStatusStepper({ order }: { order: SamagriOrder }) {
  const { locale, t, fmt } = useI18n();
  const o = t.orders;
  const SHORT: Record<SamagriOrderStatus, string> = {
    PENDING_PAYMENT: o.stepPayment,
    PLACED: o.stepPlaced,
    PACKED: o.stepPacked,
    OUT_FOR_DELIVERY: o.stepOnTheWay,
    DELIVERED: o.stepDelivered,
    CANCELLED: t.stepper.cancelled,
  };
  const meta = SAMAGRI_ORDER_STATUS_META_I18N[locale][order.status];
  const cancelled = order.status === 'CANCELLED';
  const current = SAMAGRI_ORDER_FLOW.indexOf(order.status); // -1 while awaiting payment
  const done = order.status === 'DELIVERED';
  return (
    <View>
      <View className="flex-row items-center gap-3">
        {cancelled ? (
          <View className="h-9 w-9 items-center justify-center rounded-full bg-sand">
            <X size={18} color={colors.muted} />
          </View>
        ) : (
          <Diya size={30} lit={!done} />
        )}
        <View className="flex-1">
          <Text className="font-heading text-lg text-sandalwood">{meta.label}</Text>
          <Text className="font-body text-[13px] text-sandalwood-soft">{meta.hint}</Text>
        </View>
      </View>
      {!cancelled ? (
        <View className="mt-5 flex-row">
          {SAMAGRI_ORDER_FLOW.map((s, i) => {
            const isDone = i < current || done;
            const active = i === current && !done;
            const time = i <= current ? stamp(order, s) : null;
            return (
              <View key={s} className="flex-1 items-center">
                <View className="w-full flex-row items-center">
                  <View style={{ flex: 1, height: 2, backgroundColor: i === 0 ? 'transparent' : i <= current ? colors.saffron : colors.line }} />
                  <View
                    className="h-8 w-8 items-center justify-center rounded-full border-2"
                    style={{
                      borderColor: isDone ? colors.success : active ? colors.saffron : colors.line,
                      backgroundColor: isDone ? colors.success : active ? colors.saffron : colors.white,
                    }}>
                    {isDone ? (
                      <Check size={15} color={colors.white} strokeWidth={3} />
                    ) : (
                      <Text className="font-body-bold text-xs" style={{ color: active ? colors.white : colors.muted }}>
                        {i + 1}
                      </Text>
                    )}
                  </View>
                  <View style={{ flex: 1, height: 2, backgroundColor: i === SAMAGRI_ORDER_FLOW.length - 1 ? 'transparent' : i < current ? colors.saffron : colors.line }} />
                </View>
                <Text className="mt-1.5 text-center font-body-semibold text-[11px]" style={{ color: active ? colors.saffronDark : isDone ? colors.sandalwood : colors.muted }}>
                  {SHORT[s]}
                </Text>
                {time ? <Text className="font-body text-[10px] text-muted">{time}</Text> : null}
              </View>
            );
          })}
        </View>
      ) : (
        <View className="mt-3 rounded-xl bg-sand px-3 py-2">
          <Text className="font-body text-[13px] text-muted">
            {order.cancelled_at ? fmt(o.cancelledOn, { date: formatDateTimeL(order.cancelled_at, locale) }) : t.stepper.cancelled}
            {order.cancel_reason ? ` · ${order.cancel_reason}` : ''}
          </Text>
        </View>
      )}
    </View>
  );
}

export function OrderItemsList({ items }: { items: OrderItemRow[] }) {
  const { locale, t, fmt } = useI18n();
  const nameOf = (i: OrderItemRow) => (i.samagri_items ? localized(i.samagri_items, 'name', locale) : i.item_name);
  const packOf = (i: OrderItemRow) =>
    i.samagri_items && i.samagri_items.pack_label === i.pack_label ? localized(i.samagri_items, 'pack_label', locale) : i.pack_label;
  const sorted = [...items].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return (
    <View>
      {sorted.map((i, idx) => (
        <View key={i.samagri_item_id} className="flex-row items-center py-2" style={{ borderTopWidth: idx === 0 ? 0 : 1, borderTopColor: colors.sand }}>
          {i.samagri_items?.slug ? (
            <SamagriImage item={{ slug: i.samagri_items.slug, category: i.samagri_items.category ?? '', image_url: i.samagri_items.image_url }} size={34} />
          ) : null}
          <View className="ml-2.5 flex-1">
            <Text className="font-body-semibold text-[13px] text-ink">{nameOf(i)}</Text>
            <Text className="font-body text-[11px] text-muted">
              {packOf(i)} · {fmt(t.samagri.each, { price: formatINR(i.unit_price) })}
            </Text>
          </View>
          <Text className="font-body text-[13px] text-sandalwood-soft">× {i.qty}</Text>
          <Text className="ml-3 min-w-[60px] text-right font-body-bold text-[13px] text-sandalwood">{formatINR(i.line_total)}</Text>
        </View>
      ))}
    </View>
  );
}

export function OrderTotals({ order }: { order: SamagriOrder }) {
  const { t } = useI18n();
  return (
    <View>
      <Row label={t.orders.itemsRow} value={formatINR(order.items_subtotal)} />
      {order.fulfilment === 'DELIVERY' ? <Row label={t.orders.delivery} value={order.delivery_fee > 0 ? formatINR(order.delivery_fee) : t.common.free} /> : null}
      {order.discount_amount > 0 ? (
        <Row label={`${t.orders.discount}${order.coupon_code ? ` (${order.coupon_code})` : ''}`} value={`−${formatINR(order.discount_amount)}`} tone="success" />
      ) : null}
      <View className="my-1 h-px bg-line" />
      <Row label={t.common.total} value={formatINR(order.total_amount)} strong />
    </View>
  );
}

/**
 * The itemised Samagri kit attached to a booking (WITH_PRIEST order). Its status follows the
 * booking — delivered when the pooja completes, cancelled with it — and stays live via realtime.
 */
export function KitOrderCard({ initialOrder, audience }: { initialOrder: OrderWithItems; audience: 'devotee' | 'priest' }) {
  const { locale, t, plural } = useI18n();
  const [order, setOrder] = useState<OrderWithItems>(initialOrder);
  useEffect(() => setOrder(initialOrder), [initialOrder]);
  useRealtime(`kit-order:${initialOrder.id}`, [{ table: 'samagri_orders', event: 'UPDATE', filter: `id=eq.${initialOrder.id}` }], (payload) =>
    setOrder((o) => ({ ...o, ...(payload.new as Partial<SamagriOrder>) })),
  );
  const count = order.samagri_order_items.reduce((n, i) => n + i.qty, 0);
  return (
    <Card className="mb-4">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <PackageCheck size={17} color={colors.saffron} />
            <Text className="flex-1 font-body-bold text-[15px] text-sandalwood">{audience === 'devotee' ? t.orders.kitDevotee : t.orders.kitPriest}</Text>
          </View>
          <Text className="mt-0.5 font-body text-xs text-muted">
            {order.order_code} · {plural(count, t.common.items)} · {SAMAGRI_ORDER_STATUS_META_I18N[locale][order.status].hint}
          </Text>
        </View>
        <OrderStatusBadge status={order.status} />
      </View>
      <View className="mt-2">
        <OrderItemsList items={order.samagri_order_items} />
      </View>
      {audience === 'devotee' ? (
        <View className="mt-2 border-t border-line pt-2">
          <OrderTotals order={order} />
        </View>
      ) : null}
      <Text className="mt-2 font-body text-xs text-muted">{audience === 'devotee' ? t.orders.kitIncludedDevotee : t.orders.kitIncludedPriest}</Text>
    </Card>
  );
}
