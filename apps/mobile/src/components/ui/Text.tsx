import type { TextProps } from 'react-native';

import { Text } from './AppText';

export const cn = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

type P = TextProps & { className?: string };

export function H1({ className, ...p }: P) {
  return <Text className={cn('font-heading text-[26px] leading-[34px] text-sandalwood', className)} {...p} />;
}

export function H2({ className, ...p }: P) {
  return <Text className={cn('font-heading text-xl leading-7 text-sandalwood', className)} {...p} />;
}

export function H3({ className, ...p }: P) {
  return <Text className={cn('font-body-bold text-base text-sandalwood', className)} {...p} />;
}

export function Body({ className, ...p }: P) {
  return <Text className={cn('font-body text-[15px] leading-[22px] text-ink', className)} {...p} />;
}

export function Label({ className, ...p }: P) {
  return <Text className={cn('font-body-semibold text-sm text-sandalwood', className)} {...p} />;
}

export function Caption({ className, ...p }: P) {
  return <Text className={cn('font-body text-xs leading-[18px] text-muted', className)} {...p} />;
}

/** Overline used above sections: small caps, letter-spaced, vermilion. */
export function Overline({ className, ...p }: P) {
  return <Text className={cn('font-body-bold text-[11px] uppercase tracking-[2px] text-vermilion', className)} {...p} />;
}

/** Sanskrit / mantra text in the display serif. */
export function Mantra({ className, ...p }: P) {
  return <Text className={cn('font-display-italic text-base text-saffron-dark', className)} {...p} />;
}
