import { localized, priestGallery } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { BadgeCheck, MessageSquareQuote, UserX } from 'lucide-react-native';
import { View } from 'react-native';

import { PriestAvatar } from '@/components/PriestCard';
import { PriestGallery } from '@/components/priest/PriestGallery';
import { OrnateDivider } from '@/components/brand/Divider';
import { Text } from '@/components/ui/AppText';
import { Badge, Card, Row } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { RatingSummary, StarRow } from '@/components/ui/Stars';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { formatDateL } from '@/i18n/format';
import { fetchPoojas, fetchPriestPublic, fetchPriestReviews } from '@/lib/api';
import { colors } from '@/lib/theme';
import { languageName } from '@/i18n';
import { useI18n } from '@/providers/I18nProvider';

export default function PriestProfile() {
  const { id, km } = useLocalSearchParams<{ id: string; km?: string }>();
  const { t, fmt, locale } = useI18n();
  const { data, error, loading, refreshing, reload } = useAsync(async () => {
    const [priest, reviews, poojas] = await Promise.all([fetchPriestPublic(id), fetchPriestReviews(id), fetchPoojas()]);
    return { priest, reviews, poojas: new Map(poojas.map((p) => [p.slug, p])) };
  }, [id]);

  const header = <AppHeader title={t.priestCard.profileTitle} fallback="/home" />;
  if (loading)
    return (
      <Screen header={header}>
        <LoadingView />
      </Screen>
    );
  if (error || !data)
    return (
      <Screen header={header}>
        <ErrorView message={error ?? t.common.somethingWrong} onRetry={() => void reload()} />
      </Screen>
    );
  if (!data.priest) {
    return (
      <Screen header={header}>
        <EmptyState icon={UserX} title={t.priestCardApp.unavailableTitle} body={t.priestCardApp.notActive} />
      </Screen>
    );
  }

  const p = data.priest;
  const distance = km ? Number(km) : null;
  const specialities = p.specializations.length
    ? p.specializations.map((s) => {
        const pooja = data.poojas.get(s);
        return pooja ? localized(pooja, 'name', locale) : s;
      })
    : [t.priestCard.allPoojas];

  return (
    <Screen header={header} refreshing={refreshing} onRefresh={() => void reload()}>
      <View className="items-center pt-2">
        <PriestAvatar name={p.full_name} url={p.avatar_url} size={96} />
        <H2 className="mt-3 text-center">{p.full_name}</H2>
        <View
          className="mt-1.5 flex-row items-center gap-1 rounded-full border border-success/30 bg-green-50 px-2.5 py-0.5"
          accessible
          accessibilityLabel={`${t.priestCard.verified}: ${t.priestCard.verifiedHint}`}
        >
          <BadgeCheck size={14} color={colors.success} />
          <Text className="font-body-bold text-xs text-success">{t.priestCard.verified}</Text>
        </View>
        <Caption className="mt-1 text-center">{t.priestCard.verifiedHint}</Caption>
        <View className="mt-1 flex-row flex-wrap items-center justify-center gap-x-3">
          <RatingSummary avg={p.rating_avg} count={p.rating_count} />
          <Caption>{fmt(t.priestCard.experience, { years: p.years_experience })}</Caption>
          {distance !== null && Number.isFinite(distance) && distance > 0 ? (
            <Caption className="font-body-bold text-saffron-dark">{fmt(t.priestCard.fromYou, { n: distance.toFixed(1) })}</Caption>
          ) : null}
        </View>
      </View>

      {p.bio ? <Body className="mt-4 text-center text-sandalwood-soft">{p.bio}</Body> : null}
      <OrnateDivider />

      {priestGallery(p).length > 0 ? (
        <Card className="mb-3">
          <Overline className="mb-2">{t.priestCard.photos}</Overline>
          <PriestGallery paths={priestGallery(p)} name={p.full_name} />
        </Card>
      ) : null}

      <Card className="mb-3">
        <Overline className="mb-1">{t.priestCard.fields.qualification}</Overline>
        {p.vedic_qualification ? <Row label={t.priestCard.qualification} value={p.vedic_qualification} /> : null}
        {p.vedic_school ? <Row label={t.priestCard.pathshala} value={p.vedic_school} /> : null}
        {p.gotra ? <Row label={t.priestCard.fields.gotra} value={p.gotra} /> : null}
        <Row label={t.priestCardApp.basedIn} value={fmt(t.priestCardApp.basedInValue, { city: p.base_city, km: p.service_radius_km })} />
        <Row label={t.priestCardApp.completed} value={String(p.completed_count)} />
      </Card>

      <Card className="mb-3">
        <Overline className="mb-2">{t.priestCard.languages}</Overline>
        <View className="flex-row flex-wrap gap-1.5">
          {p.languages.map((l) => (
            <Badge key={l} label={languageName(t, l)} tone="gold" />
          ))}
        </View>
        <Overline className="mb-2 mt-4">{t.priestCard.fields.specialisations}</Overline>
        <View className="flex-row flex-wrap gap-1.5">
          {specialities.map((s) => (
            <Badge key={s} label={s} tone="saffron" />
          ))}
        </View>
      </Card>

      <Overline className="mb-2 mt-2">
        {t.priestCard.reviews} ({data.reviews.length})
      </Overline>
      {data.reviews.length === 0 ? (
        <EmptyState icon={MessageSquareQuote} title={t.priestCard.noReviews} body={t.priestCardApp.firstReviews} />
      ) : (
        data.reviews.map((r) => (
          <Card key={r.id} className="mb-2.5">
            <View className="flex-row items-center justify-between">
              <Text className="font-body-bold text-sm text-sandalwood">{r.reviewer_name}</Text>
              <StarRow value={r.rating} />
            </View>
            {r.comment ? <Body className="mt-1.5 text-[14px]">{r.comment}</Body> : null}
            <Caption className="mt-1">{formatDateL(r.created_at, locale)}</Caption>
          </Card>
        ))
      )}
    </Screen>
  );
}
