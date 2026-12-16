import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';

import { Text } from './AppText';

import { cn } from './Text';
import { haptic } from '@/lib/haptics';
import { cardShadow } from '@/lib/theme';

export function Card({
  children,
  className,
  onPress,
  style,
  tone = 'white',
}: {
  children: ReactNode;
  className?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  tone?: 'white' | 'sand';
}) {
  const base = cn('rounded-2xl border border-line p-4', tone === 'white' ? 'bg-white' : 'bg-sand', className);
  if (onPress) {
    return (
      <Pressable
        onPress={() => {
          haptic.tap();
          onPress();
        }}
        className={cn(base, 'active:opacity-80')}
        style={[cardShadow, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View className={base} style={[cardShadow, style]}>
      {children}
    </View>
  );
}

export type BadgeTone = 'saffron' | 'gold' | 'success' | 'danger' | 'muted' | 'vermilion';

const badgeStyles: Record<BadgeTone, { box: string; text: string }> = {
  saffron: { box: 'bg-saffron/10 border-saffron/40', text: 'text-saffron-dark' },
  gold: { box: 'bg-sand-deep/60 border-gold/60', text: 'text-gold-deep' },
  success: { box: 'bg-success/10 border-success/40', text: 'text-success' },
  danger: { box: 'bg-danger/10 border-danger/40', text: 'text-danger' },
  muted: { box: 'bg-muted/10 border-muted/30', text: 'text-muted' },
  vermilion: { box: 'bg-vermilion border-vermilion', text: 'text-white' },
};

export function Badge({ label, tone = 'saffron', className }: { label: string; tone?: BadgeTone; className?: string }) {
  const s = badgeStyles[tone];
  return (
    <View className={cn('self-start rounded-full border px-2.5 py-0.5', s.box, className)}>
      <Text className={cn('font-body-bold text-[11px] tracking-wide', s.text)}>{label}</Text>
    </View>
  );
}

export function Chip({
  label,
  selected,
  onPress,
  className,
  icon,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  className?: string;
  /** Optional small picture before the label. */
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className={cn(
        'mr-2 mb-2 flex-row items-center gap-1.5 rounded-full border px-3.5 py-2',
        selected ? 'border-saffron bg-saffron' : 'border-line bg-white',
        className,
      )}>
      {icon}
      <Text className={cn('font-body-semibold text-[13px]', selected ? 'text-white' : 'text-sandalwood')}>{label}</Text>
    </Pressable>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View className="flex-row rounded-full border border-line bg-sand p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => {
              haptic.tap();
              onChange(o.value);
            }}
            className={cn('flex-1 items-center rounded-full py-2', active && 'bg-white')}
            style={active ? cardShadow : undefined}>
            <Text className={cn('font-body-semibold text-[13px]', active ? 'text-saffron-dark' : 'text-sandalwood-soft')}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Two-column label/value row used in summaries and price breakdowns. */
export function Row({
  label,
  value,
  strong,
  muted,
  tone,
}: {
  label: string;
  value: string;
  strong?: boolean;
  muted?: boolean;
  tone?: 'success' | 'danger' | 'accent';
}) {
  const toneClass = tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : tone === 'accent' ? 'text-saffron-dark' : null;
  return (
    <View className="flex-row items-center justify-between py-1.5">
      <Text className={cn('flex-1 pr-3 text-[14px]', strong ? 'font-body-bold text-sandalwood' : 'font-body text-ink', muted && 'text-muted', toneClass)}>
        {label}
      </Text>
      <Text className={cn('text-[14px]', strong ? 'font-body-bold text-sandalwood' : 'font-body-semibold text-ink', muted && 'text-muted', toneClass)}>
        {value}
      </Text>
    </View>
  );
}
