import { router, useFocusEffect } from 'expo-router';
import { Package } from 'lucide-react-native';
import { useCallback } from 'react';

import { OrderRow } from '@/components/samagri/OrderRow';
import { Button } from '@/components/ui/Button';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMyOrders } from '@/lib/api';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function MyOrders() {
  const { t } = useI18n();
  const { userId } = useSignedInUser();
  const { data, error, loading, refreshing, reload } = useAsync(() => fetchMyOrders(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void reload({ silent: true });
    }, [reload]),
  );
  useRealtime(`my-orders:${userId}`, [{ table: 'samagri_orders', event: '*', filter: `user_id=eq.${userId}` }], () => void reload({ silent: true }), !!userId);

  return (
    <Screen header={<AppHeader title={t.orders.title} fallback="/profile" />} refreshing={refreshing} onRefresh={() => void reload()}>
      <Caption className="mb-3">{t.orders.subtitle}</Caption>
      {loading ? (
        <LoadingView />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : !data?.length ? (
        <EmptyState icon={Package} title={t.orders.emptyTitle} body={t.orders.emptyText} action={<Button title={t.orders.browse} onPress={() => router.push('/poojas')} />} />
      ) : (
        data.map((o) => <OrderRow key={o.id} order={o} />)
      )}
    </Screen>
  );
}
