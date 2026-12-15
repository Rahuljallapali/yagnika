import { Tabs } from 'expo-router/js-tabs';
import { CalendarCheck, Flower2, Home, Sparkles, UserRound } from 'lucide-react-native';

import { TabBarIcon, useTabScreenOptions } from '@/components/TabBarIcon';
import { useSupportUnread } from '@/hooks/useSupportUnread';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function DevoteeTabs() {
  const { t } = useI18n();
  const options = useTabScreenOptions();
  // unread replies from the Yagnika team (Help & support lives under Profile)
  const unread = useSupportUnread(useAuth().userId);
  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="home" options={{ title: t.tabs.home, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Home} focused={focused} color={color} /> }} />
      <Tabs.Screen name="poojas" options={{ title: t.tabs.poojas, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Sparkles} focused={focused} color={color} /> }} />
      <Tabs.Screen name="bhakti" options={{ title: t.tabs.bhakti, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Flower2} focused={focused} color={color} /> }} />
      <Tabs.Screen
        name="bookings"
        options={{ title: t.tabs.bookings, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={CalendarCheck} focused={focused} color={color} /> }}
      />
      <Tabs.Screen name="profile" options={{ title: t.tabs.profile, tabBarBadge: unread > 0 ? unread : undefined, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={UserRound} focused={focused} color={color} /> }} />
    </Tabs>
  );
}
