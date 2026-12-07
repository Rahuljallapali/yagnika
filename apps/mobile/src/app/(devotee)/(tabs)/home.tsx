import { brand, isActiveBooking } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Flame, Home as HomeIcon, Leaf, Sparkles, Sun } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { PanchangCard } from '@/components/PanchangCard';
import { PoojaTile } from '@/components/PoojaCard';
import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, H2, Mantra, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useCatalog } from '@/hooks/useCatalog';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyBookings } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';

const CATEGORY_ICONS = [HomeIcon, Leaf, Flame, Sparkles, Sun];

function greeting(now = new Date()) {
  const istHour = (now.getUTCHours() + 5 + Math.floor((now.getUTCMinutes() + 30) / 60)) % 24;
  if (istHour < 12) return 'Suprabhat';
  if (istHour < 17) return 'Shubh Dopahar';
  return 'Shubh Sandhya';
}

export default function DevoteeHome() {
  const { userId, profile } = useSignedInUser();
  const catalog = useCatalog();
  const location = useDeviceLocation();
  const bookings = useAsync(() => fetchMyBookings(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void bookings.reload({ silent: true });
      // reload is stable; refresh whenever the tab regains focus
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  useRealtime(`home-bookings:${userId}`, [{ table: 'bookings', event: '*', filter: `user_id=eq.${userId}` }], () => void bookings.reload({ silent: true }), !!userId);

  const active = useMemo(() => (bookings.data ?? []).filter((b) => isActiveBooking(b.status)), [bookings.data]);
  const firstName = profile?.full_name?.split(' ')[0];

  const refresh = () => {
    void catalog.reload();
    void bookings.reload();
    void location.request(true);
  };

  return (
    <Screen inTabs refreshing={catalog.refreshing || bookings.refreshing} onRefresh={refresh}>
      <View className="flex-row items-center justify-between pb-2 pt-1">
        <Logo size={34} />
      </View>
      <View className="mb-4 mt-2">
        <H2>
          {greeting()}
          {firstName ? `, ${firstName}` : ''} 🙏
        </H2>
        <Mantra className="mt-0.5 text-sm">{brand.tagline}</Mantra>
      </View>

      <PanchangCard
        coords={location.coords}
        place={location.place}
        locationStatus={location.status}
        onRequestLocation={() => void location.request(true)}
        poojas={catalog.data?.poojas ?? []}
      />

      {active.length ? (
        <View className="mt-6">
          <View className="mb-2 flex-row items-center justify-between">
            <Overline>Your active bookings</Overline>
            <Pressable onPress={() => router.push('/bookings')} hitSlop={8}>
              <Text className="font-body-bold text-xs text-saffron-dark">See all</Text>
            </Pressable>
          </View>
          {active.slice(0, 3).map((b) => (
            <BookingCard key={b.id} booking={b} href={{ pathname: '/booking/[id]', params: { id: b.id } }} />
          ))}
        </View>
      ) : null}

      <OrnateDivider style={{ marginTop: 22 }} />

      {catalog.loading ? (
        <LoadingView />
      ) : catalog.error || !catalog.data ? (
        <ErrorView message={catalog.error ?? 'Could not load poojas.'} onRetry={() => void catalog.reload()} />
      ) : (
        <>
          <Overline className="mb-2">Browse by category</Overline>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px]" contentContainerStyle={{ paddingHorizontal: 18 }}>
            {catalog.data.categories.map((c, i) => {
              const Icon = CATEGORY_ICONS[i % CATEGORY_ICONS.length];
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    haptic.tap();
                    router.push({ pathname: '/poojas', params: { category: c.slug } });
                  }}
                  className="mr-3 w-32 items-center rounded-2xl border border-line bg-white px-2 py-3 active:opacity-80"
                  style={cardShadow}>
                  <View className="h-11 w-11 items-center justify-center rounded-full bg-sand">
                    <Icon size={20} color={colors.saffron} />
                  </View>
                  <Text numberOfLines={2} className="mt-2 text-center font-body-semibold text-xs text-sandalwood">
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="mb-2 mt-6 flex-row items-center justify-between">
            <Overline>Featured poojas</Overline>
            <Pressable onPress={() => router.push('/poojas')} hitSlop={8} className="flex-row items-center">
              <Text className="font-body-bold text-xs text-saffron-dark">All poojas</Text>
              <ChevronRight size={14} color={colors.saffronDark} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px]" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 6 }}>
            {catalog.data.poojas.map((p) => (
              <PoojaTile key={p.id} pooja={p} />
            ))}
          </ScrollView>
        </>
      )}

      {!active.length && !bookings.loading ? (
        <View className="mt-6 rounded-3xl bg-vermilion p-5">
          <Text className="font-heading text-lg text-sand">Plan your next ritual</Text>
          <Caption className="mt-1 text-[13px] text-sand-deep">
            Verified Vedic Pandits, muhurat-aware slots and an exact samagri list — all in one place.
          </Caption>
          <Button title="Explore poojas" variant="outline" className="mt-4" onPress={() => router.push('/poojas')} />
        </View>
      ) : null}
    </Screen>
  );
}
