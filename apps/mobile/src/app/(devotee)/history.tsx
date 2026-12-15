import { formatINR, type BookingStatus, type Refund } from '@yagnika/shared';
import { router } from 'expo-router';
import { FileText, History as HistoryIcon, PenLine, RotateCcw } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BookingCard } from '@/components/BookingCard';
import { RefundStatus } from '@/components/RefundStatus';
import { emptyFilter, HistoryFilters, type FilterValue } from '@/components/history/HistoryFilters';
import { OrderRow } from '@/components/samagri/OrderRow';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { AppHeader } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { poojaIdsMatching, useCatalog } from '@/hooks/useCatalog';
import { usePaged } from '@/hooks/usePaged';
import { useReceipt } from '@/hooks/useReceipt';
import {
  fetchBookingHistory,
  fetchBookingTotals,
  fetchOrderHistory,
  fetchOrderTotals,
  fetchRefunds,
  fetchReviewedBookingIds,
  type BookingWithPooja,
  type HistoryFilter,
  type OrderListRow,
} from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { DiyaSpinner } from '@/components/brand/Diya';

type Tab = 'completed' | 'cancelled' | 'orders';
const STATUSES: Record<Exclude<Tab, 'orders'>, BookingStatus[]> = { completed: ['COMPLETED'], cancelled: ['CANCELLED'] };
const PAGE = 12;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-1 items-center">
      <Text className="font-heading text-base text-sandalwood">{value}</Text>
      <Text numberOfLines={2} className="text-center font-body text-[11px] text-muted">
        {label}
      </Text>
    </View>
  );
}

/** Devotee history: completed / cancelled poojas and Samagri orders, with receipts. */
export default function DevoteeHistory() {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const { userId } = useSignedInUser();
  const catalog = useCatalog();
  const receipt = useReceipt();
  const [tab, setTab] = useState<Tab>('completed');
  const [filter, setFilter] = useState<FilterValue>(emptyFilter);

  const poojas = useMemo(() => catalog.data?.poojas ?? [], [catalog.data]);
  const query: HistoryFilter = useMemo(
    () => ({ ...filter, searchPoojaIds: poojaIdsMatching(poojas, filter.search) }),
    [filter, poojas],
  );
  const key = JSON.stringify(query);

  const bookings = usePaged<BookingWithPooja>((offset, limit) => fetchBookingHistory(userId, STATUSES[tab === 'orders' ? 'completed' : tab], query, offset, limit), [tab, key, userId], PAGE, tab !== 'orders' && !!userId);
  const orders = usePaged<OrderListRow>((offset, limit) => fetchOrderHistory(userId, query, offset, limit), [key, userId], PAGE, tab === 'orders' && !!userId);
  const totals = useAsync(
    () => (tab === 'orders' ? fetchOrderTotals(userId, query) : fetchBookingTotals(userId, STATUSES[tab], query)),
    [tab, key, userId],
    !!userId,
  );

  const bookingIds = useMemo(() => bookings.rows.map((b) => b.id), [bookings.rows]);
  const reviewed = useAsync(() => fetchReviewedBookingIds(bookingIds), [bookingIds.join(',')], tab === 'completed' && bookingIds.length > 0);
  const refundTargets = useMemo(
    () =>
      tab === 'cancelled'
        ? { bookingIds: bookings.rows.filter((b) => b.amount_paid > 0).map((b) => b.id) }
        : tab === 'orders'
          ? { orderIds: orders.rows.filter((o) => o.status === 'CANCELLED' && o.payment_status === 'PAID').map((o) => o.id) }
          : null,
    [tab, bookings.rows, orders.rows],
  );
  const refunds = useAsync(() => (refundTargets ? fetchRefunds(refundTargets) : Promise.resolve([] as Refund[])), [JSON.stringify(refundTargets)], !!refundTargets);
  const refundsFor = (bookingId: string | null, orderId: string | null) =>
    (refunds.data ?? []).filter((r) => (bookingId ? r.booking_id === bookingId : r.samagri_order_id === orderId));

  const list = tab === 'orders' ? orders : bookings;
  const filtered = filter.year != null || filter.poojaId != null || filter.search.trim() !== '';
  const tot = totals.data;

  const header = (
    <View>
      <Caption className="mb-3">{t.history.subtitle}</Caption>
      <View className="mb-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'completed', label: t.history.completed },
            { value: 'cancelled', label: t.history.cancelled },
            { value: 'orders', label: t.history.orders },
          ]}
        />
      </View>
      <HistoryFilters value={filter} onChange={setFilter} poojas={poojas} placeholder={tab === 'orders' ? t.history.searchOrders : t.history.searchBookings} />
      {tot && tot.count > 0 ? (
        <View className="mb-3 flex-row rounded-2xl border border-gold/50 bg-sand px-2 py-3">
          <Stat label={tab === 'orders' ? t.history.statOrders : t.history.statPoojas} value={String(tot.count)} />
          {tab !== 'cancelled' ? <Stat label={t.history.statSpent} value={formatINR(tot.spent)} /> : null}
          {tab === 'completed' && tot.tips > 0 ? <Stat label={t.history.statTips} value={formatINR(tot.tips)} /> : null}
          {tot.saved > 0 ? <Stat label={t.history.statSaved} value={formatINR(tot.saved)} /> : null}
        </View>
      ) : null}
    </View>
  );

  const bookingFooter = (b: BookingWithPooja) => (
    <View className="-mt-2 mb-3 flex-row flex-wrap items-center gap-2 rounded-b-2xl border border-t-0 border-line bg-white px-3 pb-2 pt-3">
      <Button title={t.history.receipt} icon={FileText} variant="ghost" size="sm" block={false} loading={receipt.busyId === b.id} onPress={() => void receipt.booking(b.id)} />
      {b.poojas ? (
        <Button
          title={t.history.bookAgain}
          icon={RotateCcw}
          variant="ghost"
          size="sm"
          block={false}
          onPress={() => router.push({ pathname: '/pooja/[slug]', params: { slug: b.poojas!.slug } })}
        />
      ) : null}
      {b.status === 'COMPLETED' && b.priest_id ? (
        reviewed.data?.has(b.id) ? (
          <Text className="font-body-semibold text-xs text-success">✓ {t.history.reviewed}</Text>
        ) : (
          <Button title={t.history.writeReview} icon={PenLine} variant="ghost" size="sm" block={false} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } })} />
        )
      ) : null}
      {b.status === 'CANCELLED' && b.amount_paid > 0 ? (
        <View className="w-full">
          <RefundStatus refunds={refundsFor(b.id, null)} owed={b.amount_paid - b.cancellation_fee} compact />
        </View>
      ) : null}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={t.history.title} fallback="/profile" />
      <FlatList<BookingWithPooja | OrderListRow>
        data={list.rows as (BookingWithPooja | OrderListRow)[]}
        keyExtractor={(r) => r.id}
        contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: Math.max(insets.bottom, 16) + 16 }}
        ListHeaderComponent={header}
        refreshControl={<RefreshControl refreshing={list.refreshing} onRefresh={() => void list.refresh()} tintColor={colors.saffron} colors={[colors.saffron]} />}
        onEndReachedThreshold={0.4}
        onEndReached={() => void list.loadMore()}
        renderItem={({ item }) =>
          'order_code' in item ? (
            <OrderRow
              order={item}
              footer={
                <View>
                  <Button title={t.history.receipt} icon={FileText} variant="ghost" size="sm" block={false} loading={receipt.busyId === item.id} onPress={() => void receipt.order(item.id)} />
                  {item.status === 'CANCELLED' && item.payment_status === 'PAID' ? <RefundStatus refunds={refundsFor(null, item.id)} owed={item.total_amount} compact /> : null}
                </View>
              }
            />
          ) : (
            <View>
              <BookingCard booking={item} href={{ pathname: '/booking/[id]', params: { id: item.id } }} />
              {bookingFooter(item)}
            </View>
          )
        }
        ListEmptyComponent={
          list.loading ? (
            <LoadingView />
          ) : list.error ? (
            <ErrorView message={list.error} onRetry={() => void list.refresh()} />
          ) : (
            <EmptyState
              icon={HistoryIcon}
              title={filtered ? t.history.noMatch : t.history.emptyTitle}
              body={filtered ? undefined : tab === 'orders' ? t.history.emptyOrders : t.history.emptyBookings}
              action={filtered ? <Button title={t.catalog.clear} variant="outline" onPress={() => setFilter(emptyFilter)} /> : undefined}
            />
          )
        }
        ListFooterComponent={
          list.rows.length ? (
            list.loadingMore ? (
              <View className="items-center py-4">
                <DiyaSpinner />
                <Caption>{t.app.loadingMore}</Caption>
              </View>
            ) : !list.hasMore ? (
              <Caption className="py-4 text-center">{t.app.end}</Caption>
            ) : undefined
          ) : undefined
        }
      />
    </View>
  );
}
