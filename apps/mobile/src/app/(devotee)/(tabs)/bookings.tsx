import { isActiveBooking } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { CalendarHeart } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyBookings } from '@/lib/api';
import { useSignedInUser } from '@/providers/AuthProvider';

export default function MyBookings() {
  const { userId } = useSignedInUser();
  const [tab, setTab] = useState<'active' | 'past'>('active');
  const { data, error, loading, refreshing, reload } = useAsync(() => fetchMyBookings(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: true });
    }, [reload]),
  );
  useRealtime(`my-bookings:${userId}`, [{ table: 'bookings', event: '*', filter: `user_id=eq.${userId}` }], () => void reload({ silent: true }), !!userId);

  const list = useMemo(() => {
    const all = data ?? [];
    return tab === 'active'
      ? all.filter((b) => isActiveBooking(b.status)).sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start))
      : all.filter((b) => !isActiveBooking(b.status));
  }, [data, tab]);

  return (
    <Screen inTabs header={<AppHeader title="My bookings" back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: 'Upcoming & live' },
            { value: 'past', label: 'Past' },
          ]}
        />
      </View>
      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={CalendarHeart}
          title={tab === 'active' ? 'No upcoming poojas' : 'No past poojas yet'}
          body={tab === 'active' ? 'Book a verified Pandit for your next ritual in a few taps.' : 'Completed and cancelled bookings appear here.'}
          action={tab === 'active' ? <Button title="Book a pooja" onPress={() => router.push('/poojas')} /> : undefined}
        />
      ) : (
        list.map((b) => <BookingCard key={b.id} booking={b} href={{ pathname: '/booking/[id]', params: { id: b.id } }} />)
      )}
    </Screen>
  );
}
