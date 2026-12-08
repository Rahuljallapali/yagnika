import { Star } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from './AppText';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

export function StarRow({ value, size = 14 }: { value: number; size?: number }) {
  const { t, fmt } = useI18n();
  return (
    <View className="flex-row items-center" accessibilityLabel={fmt(t.priestCard.outOf5, { n: value.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={size} color={colors.gold} fill={i <= Math.round(value) ? colors.gold : 'transparent'} />
      ))}
    </View>
  );
}

export function RatingSummary({ avg, count }: { avg: number; count: number }) {
  const { t } = useI18n();
  if (!count) return <Text className="font-body-semibold text-xs text-saffron-dark">{t.priestCard.newOn}</Text>;
  return (
    <View className="flex-row items-center gap-1">
      <Star size={13} color={colors.gold} fill={colors.gold} />
      <Text className="font-body-bold text-[13px] text-sandalwood">{avg.toFixed(1)}</Text>
      <Text className="font-body text-xs text-muted">({count})</Text>
    </View>
  );
}

export function StarInput({ value, onChange, size = 36 }: { value: number; onChange: (v: number) => void; size?: number }) {
  const { t, plural } = useI18n();
  return (
    <View className="flex-row justify-center gap-2" accessibilityRole="adjustable" accessibilityLabel={t.tracker.rating}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Pressable
          key={i}
          hitSlop={6}
          accessibilityLabel={plural(i, t.tracker.stars)}
          onPress={() => {
            haptic.tap();
            onChange(i);
          }}>
          <Star size={size} color={colors.gold} fill={i <= value ? colors.gold : 'transparent'} />
        </Pressable>
      ))}
    </View>
  );
}
