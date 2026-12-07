import { formatDateIST } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { BadgeCheck, MessageSquareQuote, UserX } from 'lucide-react-native';
import { Text, View } from 'react-native';

import { PriestAvatar } from '@/components/PriestCard';
import { OrnateDivider } from '@/components/brand/Divider';
import { Badge, Card, Row } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { RatingSummary, StarRow } from '@/components/ui/Stars';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { fetchPoojas, fetchPriestPublic, fetchPriestReviews } from '@/lib/api';
import { colors } from '@/lib/theme';

export default function PriestProfile() {
  const { id, km } = useLocalSearchParams<{ id: string; km?: string }>();
  const { data, error, loading, refreshing, reload } = useAsync(async () => {
    const [priest, reviews, poojas] = await Promise.all([fetchPriestPublic(id), fetchPriestReviews(id), fetchPoojas()]);
    return { priest, reviews, poojaNames: new Map(poojas.map((p) => [p.slug, p.name])) };
  }, [id]);

  const header = <AppHeader title="Pandit profile" fallback="/home" />;
  if (loading) return <Screen header={header}><LoadingView /></Screen>;
  if (error || !data) return <Screen header={header}><ErrorView message={error ?? 'Could not load this Pandit.'} onRetry={() => void reload()} /></Screen>;
  if (!data.priest) {
    return (
      <Screen header={header}>
        <EmptyState icon={UserX} title="Profile unavailable" body="This Pandit is not currently active on Yagnika." />
      </Screen>
    );
  }

  const p = data.priest;
  const distance = km ? Number(km) : null;
  const specialities = p.specializations.length ? p.specializations.map((s) => data.poojaNames.get(s) ?? s) : ['All poojas on Yagnika'];

  return (
    <Screen header={header} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="items-center pt-2">
        <PriestAvatar name={p.full_name} size={92} />
        <View className="mt-3 flex-row items-center gap-1.5">
          <H2 className="text-center">{p.full_name}</H2>
          <BadgeCheck size={20} color={colors.success} />
        </View>
        <View className="mt-1 flex-row items-center gap-3">
          <RatingSummary avg={p.rating_avg} count={p.rating_count} />
          <Caption>{p.years_experience} yrs experience</Caption>
          {distance !== null && Number.isFinite(distance) ? <Caption className="font-body-bold text-saffron-dark">{distance.toFixed(1)} km away</Caption> : null}
        </View>
      </View>

      {p.bio ? <Body className="mt-4 text-center text-sandalwood-soft">{p.bio}</Body> : null}
      <OrnateDivider />

      <Card className="mb-3">
        <Overline className="mb-1">Vedic credentials</Overline>
        {p.vedic_qualification ? <Row label="Qualification / Shakha" value={p.vedic_qualification} /> : null}
        {p.vedic_school ? <Row label="Pathshala" value={p.vedic_school} /> : null}
        {p.gotra ? <Row label="Gotra" value={p.gotra} /> : null}
        <Row label="Based in" value={`${p.base_city} · serves ${p.service_radius_km} km`} />
        <Row label="Poojas completed" value={String(p.completed_count)} />
      </Card>

      <Card className="mb-3">
        <Overline className="mb-2">Languages</Overline>
        <View className="flex-row flex-wrap gap-1.5">
          {p.languages.map((l) => (
            <Badge key={l} label={l} tone="gold" />
          ))}
        </View>
        <Overline className="mb-2 mt-4">Specialities</Overline>
        <View className="flex-row flex-wrap gap-1.5">
          {specialities.map((s) => (
            <Badge key={s} label={s} tone="saffron" />
          ))}
        </View>
      </Card>

      <Overline className="mb-2 mt-2">Reviews ({data.reviews.length})</Overline>
      {data.reviews.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title="No reviews yet" body="Be among the first families to be served by this Pandit." />
      ) : (
        data.reviews.map((r) => (
          <Card key={r.id} className="mb-2.5">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-bold text-sm text-sandalwood">{r.reviewer_name}</Text>
              <StarRow value={r.rating} />
            </View>
            {r.comment ? <Body className="mt-1.5 text-[14px]">{r.comment}</Body> : null}
            <Caption className="mt-1">{formatDateIST(r.created_at)}</Caption>
          </Card>
        ))
      )}
    </Screen>
  );
}
