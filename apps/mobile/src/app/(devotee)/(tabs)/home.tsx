import { brand, isActiveBooking, localized } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { ChevronRight, Flame, Home as HomeIcon, Leaf, Megaphone, Sparkles, Sun } from 'lucide-react-native';
import { useCallback, useMemo } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { BlockedNotice } from '@/components/Notices';
import { PanchangCard } from '@/components/PanchangCard';
import { UpcomingFestivals } from '@/components/bhakti/UpcomingFestivals';
import { PoojaTile } from '@/components/PoojaCard';
import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { PushCard } from '@/components/notify/PushCard';
import { OfferCards, offersFor } from '@/components/offers/Offers';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, H2, Mantra, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useCatalog, useOffers } from '@/hooks/useCatalog';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyBookings } from '@/lib/api';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

const CATEGORY_ICONS = [HomeIcon, Leaf, Flame, Sparkles, Sun];

function istHour(now = new Date()) {
  return new Date(now.getTime() + 330 * 60000).getUTCHours();
}

export default function DevoteeHome() {
  const { t, locale } = useI18n();
  const { userId, profile } = useSignedInUser();
  const catalog = useCatalog();
  const offers = useOffers();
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
  const liveOffers = useMemo(() => offersFor(offers.data ?? [], null, null), [offers.data]);
  const firstName = profile?.full_name?.split(' ')[0];
  const hour = istHour();
  const greeting = hour < 12 ? t.greet.morning : hour < 17 ? t.greet.afternoon : t.greet.evening;
  const settings = catalog.data?.settings;
  const announcement = settings?.announcement_active ? (settings.announcement?.[locale]?.trim() || settings.announcement?.en?.trim() || null) : null;

  const refresh = () => {
    void catalog.reload();
    void bookings.reload();
    void offers.reload();
    void location.request(true);
  };

  return (
    <Screen inTabs refreshing={catalog.refreshing || bookings.refreshing} onRefresh={refresh}>
      <View className="flex-row items-center justify-between pb-2 pt-1">
        <Logo size={34} />
        <LanguageSwitcher />
      </View>
      <View className="mb-4 mt-2">
        <H2>
          {greeting}
          {firstName ? `, ${firstName}` : ''} 🙏
        </H2>
        <Mantra className="mt-0.5 text-sm">{locale === 'en' ? brand.tagline : t.brand.tagline}</Mantra>
      </View>

      {profile?.is_blocked ? <BlockedNotice reason={profile.blocked_reason} compact /> : null}
      <PushCard />

      {announcement ? (
        <View className="mb-4 flex-row items-start gap-2.5 rounded-2xl border border-gold/60 bg-sand px-4 py-3">
          <Megaphone size={18} color={colors.vermilion} style={{ marginTop: 2 }} />
          <View className="flex-1">
            <Text className="font-body-bold text-[11px] uppercase tracking-[1.5px] text-vermilion">{t.homeApp.announcement}</Text>
            <Text className="mt-0.5 font-body-medium text-[14px] leading-5 text-sandalwood">{announcement}</Text>
          </View>
        </View>
      ) : null}

      <PanchangCard
        coords={location.coords}
        place={location.place}
        locationStatus={location.status}
        onRequestLocation={() => void location.request(true)}
        poojas={catalog.data?.poojas ?? []}
      />
      <UpcomingFestivals coords={location.coords} />

      {active.length ? (
        <View className="mt-6">
          <View className="mb-2 flex-row items-center justify-between">
            <Overline>{t.dashboard.active}</Overline>
            <Pressable onPress={() => router.push('/bookings')} hitSlop={8}>
              <Text className="font-body-bold text-xs text-saffron-dark">{t.common.viewAll}</Text>
            </Pressable>
          </View>
          {active.slice(0, 3).map((b) => (
            <BookingCard key={b.id} booking={b} href={{ pathname: '/booking/[id]', params: { id: b.id } }} />
          ))}
        </View>
      ) : null}

      {liveOffers.length ? (
        <View className="mt-6">
          <OfferCards offers={liveOffers} />
        </View>
      ) : null}

      <OrnateDivider style={{ marginTop: 22 }} />

      {catalog.loading ? (
        <LoadingView />
      ) : catalog.error || !catalog.data ? (
        <ErrorView message={catalog.error ?? t.home.catalogPreparing} onRetry={() => void catalog.reload()} />
      ) : (
        <>
          <Overline className="mb-2">{t.homeApp.categories}</Overline>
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
                    {localized(c, 'name', locale)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="mb-2 mt-6 flex-row items-center justify-between">
            <Overline>{t.home.featuredTitle}</Overline>
            <Pressable onPress={() => router.push('/poojas')} hitSlop={8} className="flex-row items-center">
              <Text className="font-body-bold text-xs text-saffron-dark">{t.pooja.allPoojas}</Text>
              <ChevronRight size={14} color={colors.saffronDark} />
            </Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-[18px]" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 6 }}>
            {catalog.data.poojas.slice(0, 12).map((p) => (
              <PoojaTile key={p.id} pooja={p} categorySlug={p.pooja_categories?.slug} />
            ))}
          </ScrollView>
        </>
      )}

      {!active.length && !bookings.loading ? (
        <View className="mt-6 rounded-3xl bg-vermilion p-5">
          <Text className="font-heading text-lg text-sand">{t.homeApp.planTitle}</Text>
          <Caption className="mt-1 text-[13px] text-sand-deep">{t.homeApp.planText}</Caption>
          <Button title={t.dashboard.explore} variant="outline" className="mt-4" onPress={() => router.push('/poojas')} />
        </View>
      ) : null}
    </Screen>
  );
}
