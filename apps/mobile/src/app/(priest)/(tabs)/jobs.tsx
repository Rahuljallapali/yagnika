import { isActiveBooking } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { BriefcaseBusiness } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchPriestJobs } from '@/lib/api';
import { useSignedInUser } from '@/providers/AuthProvider';

type Tab = 'upcoming' | 'completed' | 'cancelled';

export default function PriestJobs() {
  const { userId } = useSignedInUser();
  const [tab, setTab] = useState<Tab>('upcoming');
  const { data, error, loading, refreshing, reload } = useAsync(() => fetchPriestJobs(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: true });
    }, [reload]),
  );
  useRealtime(`priest-jobs:${userId}`, [{ table: 'bookings', event: '*', filter: `priest_id=eq.${userId}` }], () => void reload({ silent: true }), !!userId);

  const list = useMemo(() => {
    const all = data ?? [];
    if (tab === 'upcoming') return all.filter((b) => isActiveBooking(b.status));
    if (tab === 'completed') return all.filter((b) => b.status === 'COMPLETED').reverse();
    return all.filter((b) => b.status === 'CANCELLED').reverse();
  }, [data, tab]);

  return (
    <Screen inTabs header={<AppHeader title="My jobs" back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'completed', label: 'Completed' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
      </View>
      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={BriefcaseBusiness}
          title={tab === 'upcoming' ? 'No upcoming poojas' : tab === 'completed' ? 'No completed poojas yet' : 'No cancelled poojas'}
          body={tab === 'upcoming' ? 'Accept a request from your Leads Radar to see it here.' : undefined}
          action={tab === 'upcoming' ? <Button title="Open Leads Radar" onPress={() => router.push('/leads')} /> : undefined}
        />
      ) : (
        list.map((b) => <BookingCard key={b.id} booking={b} perspective="priest" href={{ pathname: '/job/[id]', params: { id: b.id } }} />)
      )}
    </Screen>
  );
}
