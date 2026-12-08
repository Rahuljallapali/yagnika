import { formatINR, localized, PAYMENT_STATUS_LABEL_I18N } from '@yagnika/shared';
import { router } from 'expo-router';
import { ChevronRight, Package } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { OrderStatusBadge } from './OrderParts';
import { Text } from '../ui/AppText';
import { formatDateTimeL } from '@/i18n/format';
import type { OrderListRow } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/** A home-delivery Samagri order in a list. */
export function OrderRow({ order, footer }: { order: OrderListRow; footer?: ReactNode }) {
  const { t, fmt, plural, locale } = useI18n();
  const count = order.samagri_order_items.reduce((n, i) => n + i.qty, 0);
  return (
    <View className="mb-3 rounded-2xl border border-line bg-white" style={cardShadow}>
      <Pressable
        onPress={() => {
          haptic.tap();
          router.push({ pathname: '/orders/[id]', params: { id: order.id } });
        }}
        accessibilityRole="button"
        className="flex-row items-center p-3.5 active:opacity-90">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-sand">
          <Package size={22} color={colors.saffron} />
        </View>
        <View className="ml-3 flex-1">
          <Text numberOfLines={1} className="font-body-bold text-[15px] text-sandalwood">
            {order.poojas ? fmt(t.orders.samagriDot, { name: localized(order.poojas, 'name', locale) }) : t.orders.samagriOrder}
          </Text>
          <View className="mt-1 flex-row">
            <OrderStatusBadge status={order.status} />
          </View>
          <Text className="mt-1 font-body text-xs text-muted">
            {order.order_code} · {plural(count, t.common.items)} · {formatDateTimeL(order.created_at, locale)}
          </Text>
          <Text className="font-body text-xs text-muted">
            {formatINR(order.total_amount)} · {order.payment_status === 'PAID' ? t.orders.paid : PAYMENT_STATUS_LABEL_I18N[locale][order.payment_status]}
            {order.refunded_at ? ` · ${t.orders.refunded}` : ''}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>
      {footer ? <View className="border-t border-line px-3.5 py-2">{footer}</View> : null}
    </View>
  );
}
