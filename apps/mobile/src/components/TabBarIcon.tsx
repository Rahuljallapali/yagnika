import type { LucideIcon } from 'lucide-react-native';
import { View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NOTO_FAMILIES } from './ui/AppText';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/** Tab icon with a small saffron "tilak" marker above the active tab. */
export function TabBarIcon({ icon: Icon, focused, color }: { icon: LucideIcon; focused: boolean; color: ColorValue }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={{
          width: 4,
          height: 4,
          borderRadius: 2,
          marginBottom: 2,
          backgroundColor: focused ? colors.saffron : 'transparent',
        }}
      />
      <Icon size={22} color={typeof color === 'string' ? color : focused ? colors.saffronDark : colors.sandalwoodSoft} strokeWidth={focused ? 2.4 : 1.8} />
    </View>
  );
}

/** Visible bar height (icon + label), not counting the phone's gesture / button area below it. */
const TAB_BAR_CONTENT_HEIGHT = 60;

/**
 * Tab bar options with the label font for the active language (Noto for Telugu / Hindi). The bar has
 * a fixed height plus the bottom safe-area inset: Android 15+ draws apps edge-to-edge, and an
 * automatic height let the bar collapse under the gesture bar.
 */
export function useTabScreenOptions() {
  const { locale } = useI18n();
  const insets = useSafeAreaInsets();
  const font = locale === 'te' ? NOTO_FAMILIES.te[600] : locale === 'hi' ? NOTO_FAMILIES.hi[600] : 'PlusJakartaSans_600SemiBold';
  return {
    ...tabScreenOptions,
    tabBarStyle: {
      ...tabScreenOptions.tabBarStyle,
      height: TAB_BAR_CONTENT_HEIGHT + insets.bottom,
      paddingTop: 6,
      paddingBottom: insets.bottom + 6,
    },
    tabBarLabelStyle: { fontFamily: font, fontSize: locale === 'en' ? 11 : 10 },
  };
}

export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.saffronDark,
  tabBarInactiveTintColor: colors.sandalwoodSoft,
  tabBarStyle: {
    backgroundColor: colors.parchment,
    borderTopColor: colors.line,
    borderTopWidth: 1,
  },
  tabBarLabelStyle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  sceneStyle: { backgroundColor: colors.parchment },
} as const;
