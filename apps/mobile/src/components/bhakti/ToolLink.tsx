import { router, type Href } from 'expo-router';
import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Caption } from '@/components/ui/Text';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';

/** A card-style link to a Bhakti tool screen (muhurat finder, matching…). */
export function ToolLink({ href, icon: Icon, title, text }: { href: Href; icon: LucideIcon; title: string; text: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={text}
      onPress={() => {
        haptic.tap();
        router.push(href);
      }}
      className="mb-3 flex-row items-center gap-3 rounded-2xl border border-gold/60 bg-white px-4 py-3 active:opacity-80"
      style={cardShadow}>
      <View className="h-11 w-11 items-center justify-center rounded-full bg-sand">
        <Icon size={22} color={colors.saffronDark} />
      </View>
      <View className="flex-1">
        <Text className="font-body-bold text-[15px] text-sandalwood">{title}</Text>
        <Caption className="text-[12px]">{text}</Caption>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}
