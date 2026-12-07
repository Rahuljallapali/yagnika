import { formatDateIST, formatINR, isActiveBooking, todayIST } from '@yagnika/shared';
import { useFocusEffect } from 'expo-router';
import { HandHeart, IndianRupee, Sparkles, TrendingUp } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { Text, View } from 'react-native';

import { TempleArchCard } from '@/components/brand/TempleArch';
import { Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { fetchPriestJobs } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';

function Stat({ icon: Icon, label, value, tone = colors.saffron }: { icon: typeof IndianRupee; label: string; value: string; tone?: string }) {
  return (
    <Card className="mb-3 w-[48.5%]">
      <Icon size={18} color={tone} />
      <Text className="mt-2 font-heading text-lg text-sandalwood">{value}</Text>
      <Caption>{label}</Caption>
    </Card>
  );
}

/** Earnings summary computed from the Pandit's own bookings (Dakshina + kit + digital tips). */
export default function PriestEarnings() {
  const { userId } = useSignedInUser();
  const { data, error, loading, refreshing, reload } = useAsync(() => fetchPriestJobs(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: true });
    }, [reload]),
  );

  const stats = useMemo(() => {
    const all = data ?? [];
    const completed = all.filter((b) => b.status === 'COMPLETED');
    const monthPrefix = todayIST().slice(0, 7);
    const earning = (b: (typeof all)[number]) => b.dakshina_amount + b.samagri_amount + b.tip_amount;
    const thisMonth = completed.filter((b) => todayIST(new Date(b.completed_at ?? b.scheduled_start)).startsWith(monthPrefix));
    return {
      completed: [...completed].sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? '')),
      total: completed.reduce((n, b) => n + earning(b), 0),
      dakshina: completed.reduce((n, b) => n + b.dakshina_amount, 0),
      tips: all.reduce((n, b) => n + b.tip_amount, 0),
      month: thisMonth.reduce((n, b) => n + earning(b), 0),
      monthCount: thisMonth.length,
      upcoming: all.filter((b) => isActiveBooking(b.status)).reduce((n, b) => n + b.dakshina_amount + b.samagri_amount, 0),
      earning,
    };
  }, [data]);

  return (
    <Screen inTabs header={<AppHeader title="Earnings" back={false} logo />} refreshing={refreshing} onRefresh={() => void reload()}>
      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : (
        <>
          <TempleArchCard style={{ marginBottom: 16 }}>
            <Overline>Lifetime earnings</Overline>
            <Text className="mt-1 font-heading text-[34px] text-sandalwood">{formatINR(stats.total)}</Text>
            <Caption>
              From {stats.completed.length} completed {stats.completed.length === 1 ? 'pooja' : 'poojas'} · Dakshina, Samagri Kits and tips
            </Caption>
          </TempleArchCard>
          <View className="flex-row flex-wrap justify-between">
            <Stat icon={TrendingUp} label={`This month · ${stats.monthCount} poojas`} value={formatINR(stats.month)} />
            <Stat icon={HandHeart} label="Digital Dakshina tips" value={formatINR(stats.tips)} tone={colors.vermilion} />
            <Stat icon={IndianRupee} label="Dakshina earned" value={formatINR(stats.dakshina)} tone={colors.goldDeep} />
            <Stat icon={Sparkles} label="Upcoming (accepted)" value={formatINR(stats.upcoming)} tone={colors.success} />
          </View>

          <Overline className="mb-2 mt-3">Completed poojas</Overline>
          {stats.completed.length === 0 ? (
            <EmptyState icon={IndianRupee} title="No earnings yet" body="Complete your first pooja to see your Dakshina here." />
          ) : (
            stats.completed.map((b) => (
              <Card key={b.id} className="mb-2.5">
                <View className="flex-row items-center justify-between">
                  <View className="flex-1 pr-3">
                    <Text numberOfLines={1} className="font-body-bold text-[14px] text-sandalwood">
                      {b.poojas?.name ?? 'Pooja'}
                    </Text>
                    <Caption>
                      {formatDateIST(b.completed_at ?? b.scheduled_start)} · {b.booking_code}
                    </Caption>
                  </View>
                  <Text className="font-body-bold text-[15px] text-success">{formatINR(stats.earning(b))}</Text>
                </View>
                {b.tip_amount || b.samagri_amount ? (
                  <Caption className="mt-1">
                    {[
                      `Dakshina ${formatINR(b.dakshina_amount)}`,
                      b.samagri_amount ? `Kit ${formatINR(b.samagri_amount)}` : null,
                      b.tip_amount ? `Tip ${formatINR(b.tip_amount)}` : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Caption>
                ) : null}
              </Card>
            ))
          )}
        </>
      )}
    </Screen>
  );
}
