import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { BriefcaseBusiness, IndianRupee, Radar, UserRound } from 'lucide-react-native';
import { View } from 'react-native';

import { TabBarIcon, useTabScreenOptions } from '@/components/TabBarIcon';
import { Button } from '@/components/ui/Button';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useSupportUnread } from '@/hooks/useSupportUnread';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';

/** Leads, jobs and earnings are only for paid + approved Pandits (suspended ones go to /activation). */
export default function PriestTabs() {
  const { t } = useI18n();
  const options = useTabScreenOptions();
  const { priest, loading, error, active, refresh } = usePriest();
  const { signOut, userId } = useAuth();
  const unread = useSupportUnread(userId);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment }}>
        <LoadingView />
      </View>
    );
  }
  if (error && !priest) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: 24 }}>
        <ErrorView message={error} onRetry={() => void refresh()} />
        <Button title={t.app.signOut} variant="ghost" onPress={() => void signOut()} />
      </View>
    );
  }
  if (!priest) return <Redirect href="/onboarding" />;
  if (!active) return <Redirect href="/activation" />;

  return (
    <Tabs screenOptions={options}>
      <Tabs.Screen name="leads" options={{ title: t.tabs.leads, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={Radar} focused={focused} color={color} /> }} />
      <Tabs.Screen name="jobs" options={{ title: t.tabs.jobs, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={BriefcaseBusiness} focused={focused} color={color} /> }} />
      <Tabs.Screen name="earnings" options={{ title: t.tabs.earnings, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={IndianRupee} focused={focused} color={color} /> }} />
      <Tabs.Screen name="account" options={{ title: t.tabs.profile, tabBarBadge: unread > 0 ? unread : undefined, tabBarIcon: ({ focused, color }) => <TabBarIcon icon={UserRound} focused={focused} color={color} /> }} />
    </Tabs>
  );
}
