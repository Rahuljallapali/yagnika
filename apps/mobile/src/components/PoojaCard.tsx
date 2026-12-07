import { formatDuration, formatINR, type Pooja } from '@yagnika/shared';
import { router } from 'expo-router';
import { Clock } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';

import { PoojaArt } from './brand/PoojaArt';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';

type CardPooja = Pick<Pooja, 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes' | 'base_dakshina' | 'short_description'>;

const open = (slug: string) => {
  haptic.tap();
  router.push({ pathname: '/pooja/[slug]', params: { slug } });
};

/** Full-width catalog card. */
export function PoojaCard({ pooja, category }: { pooja: CardPooja; category?: string | null }) {
  return (
    <Pressable
      onPress={() => open(pooja.slug)}
      accessibilityRole="button"
      accessibilityLabel={`${pooja.name}, from ${formatINR(pooja.base_dakshina)}`}
      className="mb-4 overflow-hidden rounded-3xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaArt slug={pooja.slug} deity={pooja.deity} height={118} radius={0} />
      <View className="p-4">
        {category ? <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-vermilion">{category}</Text> : null}
        <Text className="mt-0.5 font-heading text-[17px] text-sandalwood">{pooja.name}</Text>
        {pooja.name_sanskrit ? <Text className="font-body text-[13px] text-saffron-dark">{pooja.name_sanskrit}</Text> : null}
        <Text numberOfLines={2} className="mt-1.5 font-body text-[13px] leading-5 text-ink">
          {pooja.short_description}
        </Text>
        <View className="mt-3 flex-row items-center justify-between">
          <View className="flex-row items-center gap-1">
            <Clock size={13} color={colors.muted} />
            <Text className="font-body-medium text-xs text-muted">{formatDuration(pooja.duration_minutes)}</Text>
            <Text className="ml-2 font-body-medium text-xs text-muted">· {pooja.deity}</Text>
          </View>
          <Text className="font-body-bold text-[15px] text-saffron-dark">{formatINR(pooja.base_dakshina)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

/** Compact card for horizontal carousels. */
export function PoojaTile({ pooja }: { pooja: CardPooja }) {
  return (
    <Pressable
      onPress={() => open(pooja.slug)}
      accessibilityRole="button"
      accessibilityLabel={pooja.name}
      className="mr-3 w-44 overflow-hidden rounded-2xl border border-line bg-white active:opacity-90"
      style={cardShadow}>
      <PoojaArt slug={pooja.slug} deity={pooja.deity} height={96} radius={0} />
      <View className="p-3">
        <Text numberOfLines={1} className="font-body-bold text-sm text-sandalwood">
          {pooja.name}
        </Text>
        <Text className="font-body text-xs text-muted">{formatDuration(pooja.duration_minutes)}</Text>
        <Text className="mt-1 font-body-bold text-[13px] text-saffron-dark">from {formatINR(pooja.base_dakshina)}</Text>
      </View>
    </Pressable>
  );
}
