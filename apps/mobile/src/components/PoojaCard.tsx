import { formatINR, localized, type Pooja } from '@yagnika/shared';
import { router } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { PoojaImage } from './media/PoojaImage';
import { Text } from './ui/AppText';
import { formatPoojaDurationL, formatStartingPriceL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type CardPooja = Pick<
  Pooja,
  | 'slug'
  | 'name'
  | 'name_sanskrit'
  | 'deity'
  | 'duration_minutes'
  | 'duration_max_minutes'
  | 'base_dakshina'
  | 'price_varies'
  | 'short_description'
  | 'image_url'
  | 'translations'
>;

const open = (slug: string) => {
  haptic.tap();
  router.push({ pathname: '/pooja/[slug]', params: { slug } });
};

/** Full-width catalog card. */
export function PoojaCard({ pooja, category, categorySlug }: { pooja: CardPooja; category?: string | null; categorySlug?: string | null }) {
  const { locale } = useI18n();
  const name = localized(pooja, 'name', locale);
  const price = formatStartingPriceL(formatINR(pooja.base_dakshina), pooja.price_varies, locale);
  return (
    <Pressable
      onPress={() => open(pooja.slug)}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${price}`}
      className="mb-4 overflow-hidden rounded-3xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaImage pooja={{ ...pooja, categorySlug }} height={150} />
      <View className="p-4">
        {category ? <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-vermilion">{category}</Text> : null}
        <Text className="mt-0.5 font-heading text-[17px] text-sandalwood">{name}</Text>
        {pooja.name_sanskrit ? <Text className="font-body text-[13px] text-saffron-dark">{pooja.name_sanskrit}</Text> : null}
        <Text numberOfLines={2} className="mt-1.5 font-body text-[13px] leading-5 text-ink">
          {localized(pooja, 'short_description', locale)}
        </Text>
        <View className="mt-3 flex-row items-center justify-between">
          <View className="flex-1 flex-row items-center gap-1 pr-2">
            <Clock size={13} color={colors.muted} />
            <Text numberOfLines={1} className="flex-shrink font-body-medium text-xs text-muted">
              {formatPoojaDurationL(pooja, locale)} · {localized(pooja, 'deity', locale)}
            </Text>
          </View>
          <Text className="font-body-bold text-[15px] text-saffron-dark">{price}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact card for horizontal carousels. */
export function PoojaTile({ pooja, categorySlug }: { pooja: CardPooja; categorySlug?: string | null }) {
  const { locale, t, fmt } = useI18n();
  const name = localized(pooja, 'name', locale);
  return (
    <Pressable
      onPress={() => open(pooja.slug)}
      accessibilityRole="button"
      accessibilityLabel={name}
      className="mr-3 w-44 overflow-hidden rounded-2xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaImage pooja={{ ...pooja, categorySlug }} height={110} />
      <View className="p-3">
        <Text numberOfLines={1} className="font-body-bold text-sm text-sandalwood">
          {name}
        </Text>
        <Text className="font-body text-xs text-muted">{formatPoojaDurationL(pooja, locale)}</Text>
        <Text className="mt-1 font-body-bold text-[13px] text-saffron-dark">
          {pooja.price_varies
            ? formatStartingPriceL(formatINR(pooja.base_dakshina), true, locale)
            : fmt(t.booking.dakshina, { amount: formatINR(pooja.base_dakshina) })}
        </Text>
      </View>
    </Pressable>
  );
}
