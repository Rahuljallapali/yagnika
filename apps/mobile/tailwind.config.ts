import type { Config } from 'tailwindcss';
import { colors } from '@yagnika/shared/src/brand';

/**
 * Sacred palette — the hex values come straight from @yagnika/shared so the app, the web
 * app and every generated asset stay in lock-step.
 */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        saffron: { DEFAULT: colors.saffron, dark: colors.saffronDark },
        marigold: colors.marigold,
        vermilion: colors.vermilion,
        parchment: colors.parchment,
        sand: { DEFAULT: colors.sand, deep: colors.sandDeep },
        gold: { DEFAULT: colors.gold, deep: colors.goldDeep },
        sandalwood: { DEFAULT: colors.sandalwood, soft: colors.sandalwoodSoft },
        ink: colors.ink,
        muted: colors.muted,
        line: colors.line,
        success: colors.success,
        danger: colors.danger,
      },
      fontFamily: {
        heading: ['Cinzel_700Bold'],
        'heading-regular': ['Cinzel_500Medium'],
        display: ['PlayfairDisplay_700Bold'],
        'display-italic': ['PlayfairDisplay_400Regular_Italic'],
        body: ['PlusJakartaSans_400Regular'],
        'body-medium': ['PlusJakartaSans_500Medium'],
        'body-semibold': ['PlusJakartaSans_600SemiBold'],
        'body-bold': ['PlusJakartaSans_700Bold'],
      },
      borderRadius: {
        arch: '28px',
      },
    },
  },
  plugins: [],
} satisfies Config;
