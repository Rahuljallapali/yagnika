import { isActiveBooking } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { BriefcaseBusiness, ChevronRight, History } from 'lucide-react-native';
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
import { fetchPriestJobs } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

type Tab = 'upcoming' | 'completed' | 'cancelled';

export default function PriestJobs() {
  const { t } = useI18n();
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
    if (tab === 'completed') return all.filter((b) => b.status === 'COMPLETED').reverse().slice(0, 15);
    return all.filter((b) => b.status === 'CANCELLED').reverse().slice(0, 15);
  }, [data, tab]);

  return (
    <Screen inTabs header={<AppHeader title={t.priest.jobsTitle} back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="mb-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'upcoming', label: t.jobsApp.upcoming },
            { value: 'completed', label: t.jobsApp.completed },
            { value: 'cancelled', label: t.jobsApp.cancelled },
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
          title={tab === 'upcoming' ? t.priest.noActiveTitle : tab === 'completed' ? t.jobsApp.emptyCompleted : t.jobsApp.emptyCancelled}
          body={tab === 'upcoming' ? t.priest.noActiveText : undefined}
          action={tab === 'upcoming' ? <Button title={t.priest.openRadar} onPress={() => router.push('/leads')} /> : undefined}
        />
      ) : (
        list.map((b) => <BookingCard key={b.id} booking={b} perspective="priest" href={{ pathname: '/job/[id]', params: { id: b.id } }} />)
      )}
      {tab !== 'upcoming' && !loading ? (
        <Pressable onPress={() => router.push('/past-jobs')} className="mt-2 flex-row items-center justify-center gap-1.5 rounded-2xl border border-gold/60 bg-sand py-3 active:opacity-80">
          <History size={16} color={colors.saffronDark} />
          <Text className="font-body-bold text-[14px] text-saffron-dark">{t.earningsApp.pastJobs}</Text>
          <ChevronRight size={15} color={colors.saffronDark} />
        </Pressable>
      ) : null}
    </Screen>
  );
}
