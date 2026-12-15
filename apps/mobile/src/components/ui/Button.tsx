import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from './AppText';

import { cn } from './Text';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { DiyaSpinner } from '@/components/brand/Diya';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success';

const containers: Record<Variant, string> = {
  primary: 'bg-saffron border border-saffron-dark',
  secondary: 'bg-vermilion border border-vermilion',
  outline: 'bg-parchment border border-gold',
  ghost: 'bg-transparent border border-transparent',
  danger: 'bg-parchment border border-danger',
  success: 'bg-success border border-success',
};

const labels: Record<Variant, string> = {
  primary: 'text-white',
  secondary: 'text-white',
  outline: 'text-sandalwood',
  ghost: 'text-saffron-dark',
  danger: 'text-danger',
  success: 'text-white',
};

const iconColors: Record<Variant, string> = {
  primary: colors.white,
  secondary: colors.white,
  outline: colors.sandalwood,
  ghost: colors.saffronDark,
  danger: colors.danger,
  success: colors.white,
};

interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'md' | 'sm';
  icon?: LucideIcon;
  loading?: boolean;
  disabled?: boolean;
  className?: string;
  /** stretch to the parent's width (default) */
  block?: boolean;
  accessibilityHint?: string;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  disabled = false,
  className,
  block = true,
  accessibilityHint,
}: ButtonProps) {
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={() => {
        haptic.tap();
        onPress?.();
      }}
      className={cn(
        'flex-row items-center justify-center rounded-full active:opacity-80',
        size === 'md' ? 'min-h-[50px] px-5' : 'min-h-[38px] px-4',
        block ? 'self-stretch' : 'self-start',
        containers[variant],
        inactive && 'opacity-50',
        className,
      )}>
      {loading ? (
        <DiyaSpinner size={size === 'md' ? 18 : 14} />
      ) : (
        <View className="flex-row items-center gap-2">
          {Icon ? <Icon size={size === 'md' ? 18 : 15} color={iconColors[variant]} /> : null}
          <Text className={cn('font-body-bold', size === 'md' ? 'text-[15px]' : 'text-[13px]', labels[variant])}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** Round icon-only button (headers, call / WhatsApp actions). */
export function IconButton({
  icon: Icon,
  onPress,
  label,
  tone = 'sand',
  size = 40,
  disabled,
}: {
  icon: LucideIcon;
  onPress: () => void;
  label: string;
  tone?: 'sand' | 'saffron' | 'success' | 'clear';
  size?: number;
  disabled?: boolean;
}) {
  const bg = { sand: colors.sand, saffron: colors.saffron, success: colors.success, clear: 'transparent' }[tone];
  const fg = tone === 'saffron' || tone === 'success' ? colors.white : colors.sandalwood;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, opacity: disabled ? 0.4 : 1 }}
      className="items-center justify-center active:opacity-70">
      <Icon size={size * 0.48} color={fg} />
    </Pressable>
  );
}
