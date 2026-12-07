import { BOOKING_STATUS_META, formatDateTimeIST, formatINR, PAYMENT_STATUS_LABEL } from '@yagnika/shared';
import type { Href } from 'expo-router';
import { router } from 'expo-router';
import { ChevronRight, MapPin } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { Diya } from './brand/Diya';
import { PoojaArt } from './brand/PoojaArt';
import { Badge, type BadgeTone } from './ui/Card';
import type { BookingWithPooja } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';

const toneBadge: Record<string, BadgeTone> = {
  waiting: 'gold',
  active: 'saffron',
  live: 'vermilion',
  done: 'success',
  cancelled: 'muted',
};

export function BookingCard({ booking, href, perspective = 'devotee' }: { booking: BookingWithPooja; href: Href; perspective?: 'devotee' | 'priest' }) {
  const meta = BOOKING_STATUS_META[booking.status];
  const live = meta.tone === 'active' || meta.tone === 'live';
  const amount = perspective === 'priest' ? booking.dakshina_amount + booking.samagri_amount + booking.tip_amount : booking.total_amount;
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push(href);
      }}
      accessibilityRole="button"
      className="mb-3 flex-row overflow-hidden rounded-2xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaArt slug={booking.poojas?.slug ?? booking.pooja_id} deity={booking.poojas?.deity ?? ''} height={118} radius={0} style={{ width: 78 }} />
      <View className="flex-1 p-3">
        <View className="flex-row items-center justify-between">
          <Badge label={meta.label} tone={toneBadge[meta.tone]} />
          {live ? <Diya size={14} /> : null}
        </View>
        <Text numberOfLines={1} className="mt-1.5 font-body-bold text-[15px] text-sandalwood">
          {booking.poojas?.name ?? 'Pooja'}
        </Text>
        <Text className="font-body-medium text-xs text-saffron-dark">{formatDateTimeIST(booking.scheduled_start)}</Text>
        <View className="mt-1 flex-row items-center gap-1">
          <MapPin size={11} color={colors.muted} />
          <Text numberOfLines={1} className="flex-1 font-body text-xs text-muted">
            {booking.locality}, {booking.city}
          </Text>
        </View>
        <View className="mt-1.5 flex-row items-center justify-between">
          <Text className="font-body text-[11px] text-muted">
            {booking.booking_code} · {PAYMENT_STATUS_LABEL[booking.payment_status]}
          </Text>
          <Text className="font-body-bold text-[13px] text-sandalwood">{formatINR(amount)}</Text>
        </View>
      </View>
      <View className="justify-center pr-2">
        <ChevronRight size={18} color={colors.muted} />
      </View>
    </Pressable>
  );
}
