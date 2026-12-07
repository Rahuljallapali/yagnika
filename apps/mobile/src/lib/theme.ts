import { colors } from '@yagnika/shared';

export { colors };

/** Font family names registered by the root layout (see useFonts in app/_layout.tsx). */
export const fontFamily = {
  heading: 'Cinzel_700Bold',
  headingMedium: 'Cinzel_500Medium',
  display: 'PlayfairDisplay_700Bold',
  displayItalic: 'PlayfairDisplay_400Regular_Italic',
  body: 'PlusJakartaSans_400Regular',
  bodyMedium: 'PlusJakartaSans_500Medium',
  bodySemibold: 'PlusJakartaSans_600SemiBold',
  bodyBold: 'PlusJakartaSans_700Bold',
} as const;

/** Warm drop shadow used by cards (iOS shadow + Android elevation). */
export const cardShadow = {
  shadowColor: colors.sandalwood,
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 2,
} as const;
