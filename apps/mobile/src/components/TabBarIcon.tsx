import type { LucideIcon } from 'lucide-react-native';
import { View, type ColorValue } from 'react-native';

import { colors } from '@/lib/theme';

/** Tab icon with a small saffron "tilak" marker above the active tab. */
export function TabBarIcon({ icon: Icon, focused, color }: { icon: LucideIcon; focused: boolean; color: ColorValue }) {
  return (
    <View style={{ alignItems: 'center' }}>
      <View
        style={{
          width: 5,
          height: 5,
          borderRadius: 3,
          marginBottom: 4,
          backgroundColor: focused ? colors.saffron : 'transparent',
        }}
      />
      <Icon size={22} color={typeof color === 'string' ? color : focused ? colors.saffronDark : colors.sandalwoodSoft} strokeWidth={focused ? 2.4 : 1.8} />
    </View>
  );
}

export const tabScreenOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.saffronDark,
  tabBarInactiveTintColor: colors.sandalwoodSoft,
  tabBarStyle: {
    backgroundColor: colors.parchment,
    borderTopColor: colors.line,
    borderTopWidth: 1,
    height: undefined,
    paddingTop: 2,
  },
  tabBarLabelStyle: { fontFamily: 'PlusJakartaSans_600SemiBold', fontSize: 11 },
  sceneStyle: { backgroundColor: colors.parchment },
} as const;
