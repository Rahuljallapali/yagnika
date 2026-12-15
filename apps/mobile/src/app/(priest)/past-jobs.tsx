import { BOOKING_STATUS_META_I18N, formatINR, localized, type BookingStatus } from '@yagnika/shared';
import { router } from 'expo-router';
import { BriefcaseBusiness, MapPin, MessageSquareQuote } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toneBadge } from '@/components/BookingCard';
import { emptyFilter, HistoryFilters, type FilterValue } from '@/components/history/HistoryFilters';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Segmented } from '@/components/ui/Card';
import { AppHeader } from '@/components/ui/Screen';
import { StarRow } from '@/components/ui/Stars';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Body, Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { poojaIdsMatching, useCatalog } from '@/hooks/useCatalog';
import { usePaged } from '@/hooks/usePaged';
import { formatDateL, istMonthKey, monthKeyLabelL } from '@/i18n/format';
import {
  fetchCashByBooking,
  fetchMyReviews,
  fetchPriestHistory,
  fetchPriestMonthTotals,
  fetchReviewsForBookings,
  type HistoryFilter,
  type PriestHistoryRow,
  type PriestReviewRow,
} from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { DiyaSpinner } from '@/components/brand/Diya';

type Tab = 'completed' | 'cancelled' | 'all' | 'reviews';
const STATUSES: Record<Exclude<Tab, 'reviews'>, BookingStatus[]> = {
  completed: ['COMPLETED'],
  cancelled: ['CANCELLED'],
  all: ['COMPLETED', 'CANCELLED'],
};
const PAGE = 15;

type Item = { kind: 'month'; key: string } | { kind: 'job'; row: PriestHistoryRow };

/**
 * Pandit history: past poojas with what the Pandit earned on each (dakshina + tips — never the
 * devotee's offer discount), cash they collected, the area only, and the devotee's review.
 */
export default function PriestPastJobs() {
  const { t, fmt, locale } = useI18n();
  const H = t.history;
  const insets = useSafeAreaInsets();
  const { userId } = useSignedInUser();
  const catalog = useCatalog();
  const [tab, setTab] = useState<Tab>('completed');
  const [filter, setFilter] = useState<FilterValue>(emptyFilter);

  const poojas = useMemo(() => catalog.data?.poojas ?? [], [catalog.data]);
  const query: HistoryFilter = useMemo(() => ({ ...filter, searchPoojaIds: poojaIdsMatching(poojas, filter.search) }), [filter, poojas]);
  const key = JSON.stringify(query);
  const statuses = STATUSES[tab === 'reviews' ? 'all' : tab];

  const jobs = usePaged<PriestHistoryRow>((o, l) => fetchPriestHistory(userId, statuses, query, o, l), [tab, key, userId], PAGE, tab !== 'reviews' && !!userId);
  const reviewsList = usePaged<PriestReviewRow>((o, l) => fetchMyReviews(userId, o, l), [userId], PAGE, tab === 'reviews' && !!userId);
  const months = useAsync(() => fetchPriestMonthTotals(userId, statuses, query), [tab, key, userId], tab !== 'reviews' && !!userId);

  const ids = useMemo(() => jobs.rows.map((r) => r.id), [jobs.rows]);
  const extras = useAsync(
    async () => {
      const [cash, reviews] = await Promise.all([fetchCashByBooking(ids), fetchReviewsForBookings(ids)]);
      return { cash, reviews };
    },
    [ids.join(',')],
    ids.length > 0,
  );

  const items: Item[] = useMemo(() => {
    const out: Item[] = [];
    let last = '';
    for (const row of jobs.rows) {
      const k = istMonthKey(row.scheduled_start);
      if (k !== last) {
        out.push({ kind: 'month', key: k });
        last = k;
      }
      out.push({ kind: 'job', row });
    }
    return out;
  }, [jobs.rows]);

  const filtered = filter.year != null || filter.poojaId != null || filter.search.trim() !== '';

  const header = (
    <View>
      <Caption className="mb-3">{H.priestSubtitle}</Caption>
      <View className="mb-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'completed', label: H.completed },
            { value: 'cancelled', label: H.cancelled },
            { value: 'all', label: H.all },
            { value: 'reviews', label: H.reviews },
          ]}
        />
      </View>
      {tab !== 'reviews' ? (
        <>
          <HistoryFilters value={filter} onChange={setFilter} poojas={poojas} placeholder={H.searchBookings} />
          {months.data && months.data.count > 0 ? (
            <View className="mb-3 flex-row rounded-2xl border border-gold/50 bg-sand px-2 py-3">
              <View className="flex-1 items-center">
                <Text className="font-heading text-base text-sandalwood">{months.data.count}</Text>
                <Text className="font-body text-[11px] text-muted">{H.statPoojas}</Text>
              </View>
              <View className="flex-1 items-center">
                <Text className="font-heading text-base text-success">{formatINR(months.data.earned)}</Text>
                <Text className="font-body text-[11px] text-muted">{H.statEarned}</Text>
              </View>
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );

  const renderJob = (r: PriestHistoryRow) => {
    const meta = BOOKING_STATUS_META_I18N[locale][r.status];
    const cash = extras.data?.cash[r.id] ?? 0;
    const review = extras.data?.reviews[r.id];
    return (
      <Card className="mb-2.5" onPress={() => router.push({ pathname: '/job/[id]', params: { id: r.id } })}>
        <View className="flex-row items-start justify-between gap-2">
          <View className="flex-1">
            <Text numberOfLines={1} className="font-body-bold text-[15px] text-sandalwood">
              {r.poojas ? localized(r.poojas, 'name', locale) : t.app.pooja}
            </Text>
            <Caption>
              {formatDateL(r.scheduled_start, locale)} · {r.booking_code}
            </Caption>
          </View>
          <Badge label={meta.label} tone={toneBadge[meta.tone]} />
        </View>
        <View className="mt-1 flex-row items-center gap-1">
          <MapPin size={11} color={colors.muted} />
          <Caption className="flex-1">
            {r.locality}, {r.city}
          </Caption>
        </View>
        {r.status === 'COMPLETED' ? (
          <View className="mt-2 flex-row flex-wrap gap-x-3 gap-y-1">
            {r.commission_amount != null ? (
              // Commission booking: the Pandit's share is the balance collected directly from the devotee.
              <Text className="font-body-bold text-[13px] text-success">
                {fmt(r.payment_status === 'PAID' ? t.commission.collected : t.commission.toCollect, { amount: formatINR(r.direct_balance ?? 0) })}
              </Text>
            ) : (
              <Text className="font-body-bold text-[13px] text-success">{fmt(H.dakshina, { amount: formatINR(r.dakshina_amount) })}</Text>
            )}
            {r.tip_amount > 0 ? <Text className="font-body-semibold text-[13px] text-success">{fmt(H.tip, { amount: formatINR(r.tip_amount) })}</Text> : null}
            {cash > 0 && r.commission_amount == null ? <Text className="font-body-semibold text-[13px] text-saffron-dark">{fmt(H.cash, { amount: formatINR(cash) })}</Text> : null}
          </View>
        ) : r.cancelled_at ? (
          <Caption className="mt-1">
            {fmt(H.cancelledOn, { date: formatDateL(r.cancelled_at, locale) })}
            {r.cancellation_fee > 0 ? ` · ${fmt(t.cancelApp.feeCharged, { amount: formatINR(r.cancellation_fee) })}` : ''}
          </Caption>
        ) : null}
        {review ? (
          <View className="mt-2 rounded-xl bg-sand px-3 py-2">
            <StarRow value={review.rating} />
            {review.comment ? <Body className="mt-1 text-[13px]">“{review.comment}”</Body> : null}
          </View>
        ) : null}
      </Card>
    );
  };

  const renderReview = (r: PriestReviewRow) => (
    <Card className="mb-2.5">
      <View className="flex-row items-center justify-between">
        <Text className="font-body-bold text-sm text-sandalwood">{r.reviewer_name}</Text>
        <StarRow value={r.rating} />
      </View>
      {r.comment ? <Body className="mt-1.5 text-[14px]">{r.comment}</Body> : null}
      <Caption className="mt-1">
        {r.bookings
          ? fmt(H.reviewFor, { pooja: r.bookings.poojas ? localized(r.bookings.poojas, 'name', locale) : t.app.pooja, code: r.bookings.booking_code })
          : ''}
        {' · '}
        {formatDateL(r.created_at, locale)}
      </Caption>
    </Card>
  );

  const list = tab === 'reviews' ? reviewsList : jobs;
  const footer = list.rows.length ? (
    list.loadingMore ? (
      <View className="items-center py-4">
        <DiyaSpinner />
        <Caption>{t.app.loadingMore}</Caption>
      </View>
    ) : !list.hasMore ? (
      <Caption className="py-4 text-center">{t.app.end}</Caption>
    ) : undefined
  ) : undefined;
  const empty = list.loading ? (
    <LoadingView />
  ) : list.error ? (
    <ErrorView message={list.error} onRetry={() => void list.refresh()} />
  ) : tab === 'reviews' ? (
    <EmptyState icon={MessageSquareQuote} title={t.priestCard.noReviews} body={H.noReviewsYet} />
  ) : (
    <EmptyState
      icon={BriefcaseBusiness}
      title={filtered ? H.noMatch : tab === 'cancelled' ? t.jobsApp.emptyCancelled : t.jobsApp.emptyCompleted}
      action={filtered ? <Button title={t.catalog.clear} variant="outline" onPress={() => setFilter(emptyFilter)} /> : undefined}
    />
  );
  const common = {
    contentContainerStyle: { paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 16) + 16 },
    ListHeaderComponent: header,
    ListFooterComponent: footer,
    ListEmptyComponent: empty,
    onEndReachedThreshold: 0.4,
    onEndReached: () => void list.loadMore(),
    refreshControl: <RefreshControl refreshing={list.refreshing} onRefresh={() => void list.refresh()} tintColor={colors.saffron} colors={[colors.saffron]} />,
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={H.priestTitle} fallback="/jobs" />
      {tab === 'reviews' ? (
        <FlatList<PriestReviewRow> {...common} data={reviewsList.rows} keyExtractor={(r) => r.id} renderItem={({ item }) => renderReview(item)} />
      ) : (
        <FlatList<Item>
          {...common}
          data={items}
          keyExtractor={(i) => (i.kind === 'month' ? `m-${i.key}` : i.row.id)}
          renderItem={({ item }) =>
            item.kind === 'month' ? (
              <View className="mb-2 mt-2 flex-row items-center justify-between">
                <Text className="font-body-bold text-[12px] uppercase tracking-[1.5px] text-vermilion">{monthKeyLabelL(item.key, locale)}</Text>
                {months.data?.months[item.key] != null && tab !== 'cancelled' ? (
                  <Text className="font-body-semibold text-xs text-success">{fmt(H.monthTotal, { amount: formatINR(months.data.months[item.key]) })}</Text>
                ) : null}
              </View>
            ) : (
              renderJob(item.row)
            )
          }
        />
      )}
    </View>
  );
}
