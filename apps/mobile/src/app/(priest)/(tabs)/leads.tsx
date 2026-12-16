import { localized, type Lead } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { Camera, Radar } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';

import { LeadCard } from '@/components/LeadCard';
import { Diya } from '@/components/brand/Diya';
import { PushCard } from '@/components/notify/PushCard';
import { Text } from '@/components/ui/AppText';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useCatalog } from '@/hooks/useCatalog';
import { useRealtime } from '@/hooks/useRealtime';
import { acceptBooking, declineBooking, fetchNearbyLeads, setPriestAvailability } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';

export default function LeadsRadar() {
  const { t, fmt, locale } = useI18n();
  const { profile } = useAuth();
  const { priest, setPriest } = usePriest();
  const catalog = useCatalog();
  const { data, error, loading, refreshing, reload, setData } = useAsync(fetchNearbyLeads, []);
  const [busy, setBusy] = useState<{ id: string; kind: 'accept' | 'decline' } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);
  const pingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: true });
    }, [reload]),
  );

  // lead_pings is a content-free change feed: any insert means "leads may have changed".
  useRealtime('lead-pings', [{ table: 'lead_pings', event: 'INSERT' }], () => {
    if (pingTimer.current) clearTimeout(pingTimer.current);
    pingTimer.current = setTimeout(() => void reload({ silent: true }), 400);
  });

  const poojaBySlug = useMemo(() => new Map((catalog.data?.poojas ?? []).map((p) => [p.slug, p])), [catalog.data]);
  const { direct, nearby } = useMemo(() => {
    const all = data ?? [];
    return { direct: all.filter((l) => l.is_direct_request), nearby: all.filter((l) => !l.is_direct_request) };
  }, [data]);

  const accept = async (lead: Lead) => {
    setBusy({ id: lead.booking_id, kind: 'accept' });
    setActionError(null);
    try {
      await acceptBooking(lead.booking_id);
      haptic.success();
      setData((prev) => (prev ?? []).filter((l) => l.booking_id !== lead.booking_id));
      router.push({ pathname: '/job/[id]', params: { id: lead.booking_id } });
    } catch (e) {
      haptic.error();
      setActionError(errorMessage(e));
      void reload({ silent: true });
    } finally {
      setBusy(null);
    }
  };

  const decline = (lead: Lead) => {
    const pooja = poojaBySlug.get(lead.pooja_slug);
    Alert.alert(t.leadsApp.declineTitle, fmt(t.leadsApp.declineText, { pooja: pooja ? localized(pooja, 'name', locale) : lead.pooja_name, area: lead.locality }), [
      { text: t.app.keep, style: 'cancel' },
      {
        text: t.priest.decline,
        style: 'destructive',
        onPress: async () => {
          setBusy({ id: lead.booking_id, kind: 'decline' });
          setActionError(null);
          try {
            await declineBooking(lead.booking_id);
            haptic.warning();
            setData((prev) => (prev ?? []).filter((l) => l.booking_id !== lead.booking_id));
          } catch (e) {
            setActionError(errorMessage(e));
          } finally {
            setBusy(null);
          }
        },
      },
    ]);
  };

  const toggleAvailability = async (next: boolean) => {
    setToggling(true);
    setActionError(null);
    try {
      setPriest(await setPriestAvailability(next));
      haptic.success();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setToggling(false);
    }
  };

  const available = priest?.is_available ?? false;

  const renderLead = (l: Lead) => (
    <LeadCard
      key={l.booking_id}
      lead={l}
      pooja={poojaBySlug.get(l.pooja_slug) ?? null}
      busy={busy?.id === l.booking_id ? busy.kind : null}
      onAccept={() => void accept(l)}
      onDecline={() => decline(l)}
    />
  );

  return (
    <Screen
      inTabs
      header={
        <AppHeader
          title={t.leadsApp.title}
          subtitle={fmt(t.leadsApp.subtitle, { city: priest?.base_city ?? '', km: priest?.service_radius_km ?? '' })}
          back={false}
          logo
          right={
            <View className="flex-row items-center gap-1.5">
              <Text className="font-body-semibold text-xs" style={{ color: available ? colors.success : colors.muted }}>
                {available ? t.priest.available : t.leadsApp.away}
              </Text>
              <Switch
                value={available}
                disabled={toggling}
                onValueChange={(v) => void toggleAvailability(v)}
                trackColor={{ true: colors.success, false: colors.line }}
                thumbColor={colors.white}
              />
            </View>
          }
        />
      }
      refreshing={refreshing}
      onRefresh={() => void reload()}>
      {!available ? (
        <Banner tone="warn">
          <BannerText tone="warn">{t.leadsApp.awayBanner}</BannerText>
        </Banner>
      ) : null}
      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}
      <PushCard priest />
      {!profile?.avatar_url ? (
        <Pressable onPress={() => router.push('/account')} className="mb-3 flex-row items-center gap-2 rounded-xl border border-gold/50 bg-sand px-3.5 py-3 active:opacity-80">
          <Camera size={16} color={colors.saffronDark} />
          <Text className="flex-1 font-body text-[13px] leading-5 text-sandalwood">{t.priest.addPhoto}</Text>
          <Text className="font-body-bold text-xs text-saffron-dark">{t.priest.addPhotoCta}</Text>
        </Pressable>
      ) : null}

      <View className="mb-3 flex-row items-center gap-2">
        <Diya size={16} />
        <Caption className="flex-1">{t.leadsApp.liveNote}</Caption>
      </View>

      {loading ? (
        <LoadingView label={t.leadsApp.scanning} />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : !data?.length ? (
        <EmptyState icon={Radar} title={t.priest.noLeadsTitle} body={fmt(t.priest.noLeadsText, { radius: priest?.service_radius_km ?? '' })} />
      ) : (
        <>
          {direct.length ? (
            <>
              <Overline className="mb-2">
                {t.priest.requestedYou} · {direct.length}
              </Overline>
              {direct.map(renderLead)}
            </>
          ) : null}
          {nearby.length ? (
            <>
              <Overline className="mb-2 mt-1">
                {t.priest.openNear} · {nearby.length}
              </Overline>
              {nearby.map(renderLead)}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
