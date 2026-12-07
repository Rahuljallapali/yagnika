import type { Lead } from '@yagnika/shared';
import { router, useFocusEffect } from 'expo-router';
import { Radar } from 'lucide-react-native';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Switch, Text, View } from 'react-native';

import { LeadCard } from '@/components/LeadCard';
import { Diya } from '@/components/brand/Diya';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { acceptBooking, declineBooking, fetchNearbyLeads, setPriestAvailability } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { usePriest } from '@/providers/PriestProvider';

export default function LeadsRadar() {
  const { priest, setPriest } = usePriest();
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
    Alert.alert('Decline this request?', `${lead.pooja_name} in ${lead.locality}. It will no longer appear in your leads.`, [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Decline',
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
      const row = await setPriestAvailability(next);
      setPriest(row);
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
          title="Leads Radar"
          subtitle={`${priest?.base_city ?? ''} · ${priest?.service_radius_km ?? ''} km radius`}
          back={false}
          logo
          right={
            <View className="flex-row items-center gap-1.5">
              <Text className="font-body-semibold text-xs" style={{ color: available ? colors.success : colors.muted }}>
                {available ? 'Available' : 'Away'}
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
          <BannerText tone="warn">
            You are marked Away — devotees can’t pick you and Auto-Assign skips you. You can still accept open requests below.
          </BannerText>
        </Banner>
      ) : null}
      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}

      <View className="mb-3 flex-row items-center gap-2">
        <Diya size={16} />
        <Caption className="flex-1">Live — new requests within your radius appear here automatically.</Caption>
      </View>

      {loading ? (
        <LoadingView label="Scanning for nearby poojas…" />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : !data?.length ? (
        <EmptyState
          icon={Radar}
          title="No open requests right now"
          body="Stay available — direct requests and new poojas within your service radius will appear here instantly."
        />
      ) : (
        <>
          {direct.length ? (
            <>
              <Overline className="mb-2">Requested you directly · {direct.length}</Overline>
              {direct.map(renderLead)}
            </>
          ) : null}
          {nearby.length ? (
            <>
              <Overline className="mb-2 mt-1">Nearby requests · {nearby.length}</Overline>
              {nearby.map(renderLead)}
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}
