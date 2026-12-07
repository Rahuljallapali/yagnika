import { Tabs } from 'expo-router/js-tabs';
import { CalendarCheck, Home, Sparkles, UserRound } from 'lucide-react-native';

import { TabBarIcon, tabScreenOptions } from '@/components/TabBarIcon';

export default function DevoteeTabs() {
  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen
        name="home"
        options={{ title: 'Home', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Home} focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="poojas"
        options={{ title: 'Poojas', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Sparkles} focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="bookings"
        options={{
          title: 'Bookings',
          tabBarIcon: ({ focused, color }) => <TabBarIcon icon={CalendarCheck} focused={focused} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{ title: 'Profile', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={UserRound} focused={focused} color={color} /> }}
      />
    </Tabs>
  );
}
