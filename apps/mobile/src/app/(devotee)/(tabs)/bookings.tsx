import { isActiveBooking } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { CalendarHeart, ChevronRight, History } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyBookings } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function MyBookings() {
  const { t } = useI18n();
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
      : all.filter((b) => !isActiveBooking(b.status)).slice(0, 10);
  }, [data, tab]);

  return (
    <Screen inTabs header={<AppHeader title={t.tracker.back} back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: t.bookingsApp.upcoming },
            { value: 'past', label: t.bookingsApp.past },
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
          title={tab === 'active' ? t.dashboard.noUpcomingTitle : t.bookingsApp.pastEmpty}
          body={tab === 'active' ? t.dashboard.noUpcomingText : t.bookingsApp.pastEmptyText}
          action={tab === 'active' ? <Button title={t.dashboard.bookPooja} onPress={() => router.push('/poojas')} /> : undefined}
        />
      ) : (
        list.map((b) => <BookingCard key={b.id} booking={b} href={{ pathname: '/booking/[id]', params: { id: b.id } }} />)
      )}
      {tab === 'past' && !loading ? (
        <Pressable onPress={() => router.push('/history')} className="mt-2 flex-row items-center justify-center gap-1.5 rounded-2xl border border-gold/60 bg-sand py-3 active:opacity-80">
          <History size={16} color={colors.saffronDark} />
          <Text className="font-body-bold text-[14px] text-saffron-dark">{t.bookingsApp.fullHistory}</Text>
          <ChevronRight size={15} color={colors.saffronDark} />
        </Pressable>
      ) : null}
    </Screen>
  );
}
