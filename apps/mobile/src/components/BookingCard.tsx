import { BOOKING_STATUS_META_I18N, formatINR, localized, PAYMENT_STATUS_LABEL_I18N } from '@yagnika/shared';
import type { Href } from 'expo-router';
import { router } from 'expo-router';
import { ChevronRight, MapPin } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Diya } from './brand/Diya';
import { PoojaImage } from './media/PoojaImage';
import { Text } from './ui/AppText';
import { Badge, type BadgeTone } from './ui/Card';
import { formatDateTimeL } from '@/i18n/format';
import type { BookingWithPooja } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export const toneBadge: Record<string, BadgeTone> = {
  waiting: 'gold',
  active: 'saffron',
  live: 'vermilion',
  done: 'success',
  cancelled: 'muted',
};

/**
 * A booking in a list. Pandits see their own earning (dakshina + tips — never the devotee's
 * offer discount); devotees see the booking total.
 */
export function BookingCard({ booking, href, perspective = 'devotee' }: { booking: BookingWithPooja; href: Href; perspective?: 'devotee' | 'priest' }) {
  const { locale, t, fmt } = useI18n();
  const meta = BOOKING_STATUS_META_I18N[locale][booking.status];
  const live = meta.tone === 'active' || meta.tone === 'live';
  const commission = booking.commission_amount != null;
  // Pandit: what they earn (on commission bookings the part they collect directly) + tips.
  const amount =
    perspective === 'priest'
      ? (commission ? (booking.direct_balance ?? 0) : booking.dakshina_amount) + booking.tip_amount
      : booking.total_amount;
  const p = booking.poojas;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push(href);
      }}
      accessibilityRole="button"
      className="mb-3 flex-row overflow-hidden rounded-2xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaImage pooja={{ slug: p?.slug ?? booking.pooja_id, deity: p?.deity ?? '', image_url: p?.image_url }} height={124} width={82} />
      <View className="flex-1 p-3">
        <View className="flex-row items-center justify-between">
          <Badge label={meta.label} tone={toneBadge[meta.tone]} />
          {live ? <Diya size={14} /> : null}
        </View>
        <Text numberOfLines={1} className="mt-1.5 font-body-bold text-[15px] text-sandalwood">
          {p ? localized(p, 'name', locale) : t.app.pooja}
        </Text>
        <Text className="font-body-medium text-xs text-saffron-dark">{formatDateTimeL(booking.scheduled_start, locale)}</Text>
        <View className="mt-1 flex-row items-center gap-1">
          <MapPin size={11} color={colors.muted} />
          <Text numberOfLines={1} className="flex-1 font-body text-xs text-muted">
            {booking.locality}, {booking.city}
          </Text>
        </View>
        <View className="mt-1.5 flex-row items-center justify-between">
          <Text numberOfLines={1} className="flex-1 pr-2 font-body text-[11px] text-muted">
            {booking.booking_code} · {PAYMENT_STATUS_LABEL_I18N[locale][booking.payment_status]}
          </Text>
          <Text className="font-body-bold text-[13px] text-sandalwood">{formatINR(amount)}</Text>
        </View>
        {commission && booking.status !== 'CANCELLED' ? (
          <Text numberOfLines={1} className="mt-0.5 font-body text-[11px] text-sandalwood-soft">
            {perspective === 'priest'
              ? fmt(booking.payment_status === 'PAID' ? t.commission.collected : t.commission.toCollect, { amount: formatINR(booking.direct_balance ?? 0) })
              : fmt(t.commission.cardLine, { online: formatINR(booking.advance_amount), rest: formatINR(booking.direct_balance ?? 0) })}
          </Text>
        ) : null}
      </View>
      <View className="justify-center pr-2">
        <ChevronRight size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}
