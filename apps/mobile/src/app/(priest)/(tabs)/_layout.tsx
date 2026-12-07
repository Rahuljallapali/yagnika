import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { BriefcaseBusiness, IndianRupee, Radar, UserRound } from 'lucide-react-native';
import { View } from 'react-native';

import { TabBarIcon, tabScreenOptions } from '@/components/TabBarIcon';
import { Button } from '@/components/ui/Button';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { usePriest } from '@/providers/PriestProvider';

/** Leads, jobs and earnings are only for paid + approved Pandits. */
export default function PriestTabs() {
  const { priest, loading, error, active, refresh } = usePriest();
  const { signOut } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment }}>
        <LoadingView label="Opening your Pandit desk…" />
      </View>
    );
  }
  if (error && !priest) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: 24 }}>
        <ErrorView message={error} onRetry={() => void refresh()} />
        <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
      </View>
    );
  }
  if (!priest) return <Redirect href="/onboarding" />;
  if (!active) return <Redirect href="/activation" />;

  return (
    <Tabs screenOptions={tabScreenOptions}>
      <Tabs.Screen name="leads" options={{ title: 'Leads', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Radar} focused={focused} color={color} /> }} />
      <Tabs.Screen
        name="jobs"
        options={{ title: 'My jobs', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={BriefcaseBusiness} focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="earnings"
        options={{ title: 'Earnings', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={IndianRupee} focused={focused} color={color} /> }}
      />
      <Tabs.Screen
        name="account"
        options={{ title: 'Profile', tabBarIcon: ({ focused, color }) => <TabBarIcon icon={UserRound} focused={focused} color={color} /> }}
      />
    </Tabs>
  );
}
