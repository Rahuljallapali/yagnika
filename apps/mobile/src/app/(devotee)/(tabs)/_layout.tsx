import { Tabs } from 'expo-router/js-tabs';
import { CalendarCheck, Home, Sparkles, UserRound } from 'lucide-react-native';

import { TabBarIcon, useTabScreenOptions } from '@/components/TabBarIcon';
import { useI18n } from '@/providers/I18nProvider';

export default function DevoteeTabs() {
  const { t } = useI18n();
  const options = useTabScreenOptions();
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="home" options={{ title: t.tabs.home, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Home} focused={focused} color={color} /> }} />
      <Tabs.Screen name="poojas" options={{ title: t.tabs.poojas, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Sparkles} focused={focused} color={color} /> }} />
      <Tabs.Screen
        name="bookings"
        options={{ title: t.tabs.bookings, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={CalendarCheck} focused={focused} color={color} /> }}
      />
      <Tabs.Screen name="profile" options={{ title: t.tabs.profile, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={UserRound} focused={focused} color={color} /> }} />
    </Tabs>
  );
}
