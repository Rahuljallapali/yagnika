import { router, useFocusEffect } from 'expo-router';
import { telLink } from '@yagnika/shared';
import { ChevronRight, LifeBuoy, MessageSquarePlus, PhoneCall } from 'lucide-react-native';
import { useCallback } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { EmptyState, ErrorView, LoadingView } from '@/components/ui/States';
import { Caption } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useSettings } from '@/hooks/useCatalog';
import { useRealtime } from '@/hooks/useRealtime';
import { timeAgoL } from '@/i18n/format';
import { fetchSupportThreads, type SupportThreadRow } from '@/lib/api';
import { cardShadow, colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

const unreadThread = (th: SupportThreadRow) => th.last_message_by === 'ADMIN' && new Date(th.user_last_read_at) < new Date(th.last_message_at);

/** Help & support: the user's conversations with the Yagnika team (devotees and Pandits). */
export default function SupportList() {
  const { t, fmt, locale } = useI18n();
  const S = t.support;
  const { userId, profile } = useSignedInUser();
  const settings = useSettings();
  const threads = useAsync(() => fetchSupportThreads(userId), [userId], !!userId);

  useFocusEffect(
    useCallback(() => {
      void threads.reload({ silent: true });
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );
  useRealtime(`support-list:${userId}`, [{ table: 'support_threads', event: '*', filter: `user_id=eq.${userId}` }], () => void threads.reload({ silent: true }), !!userId);

  const fallback = profile?.role === 'PRIEST' ? '/account' : '/profile';
  const list = threads.data ?? [];

  return (
    <Screen
      header={<AppHeader title={S.title} fallback={fallback} />}
      refreshing={threads.refreshing}
      onRefresh={() => void threads.reload()}
      footer={<Button title={S.newConversation} icon={MessageSquarePlus} onPress={() => router.push('/support/new')} />}>
      <Caption className="mb-4 text-[13px]">{S.subtitle}</Caption>
      {threads.loading ? (
        <LoadingView />
      ) : threads.error ? (
        <ErrorView message={threads.error} onRetry={() => void threads.reload()} />
      ) : list.length === 0 ? (
        <EmptyState icon={LifeBuoy} title={S.emptyTitle} body={S.emptyText} />
      ) : (
        list.map((th) => {
          const unread = unreadThread(th);
          const about = th.bookings ? fmt(S.aboutBooking, { code: th.bookings.booking_code }) : th.samagri_orders ? fmt(S.aboutOrder, { code: th.samagri_orders.order_code }) : null;
          return (
            <Pressable
              key={th.id}
              accessibilityRole="button"
              onPress={() => router.push({ pathname: '/support/[id]', params: { id: th.id } })}
              className="mb-3 flex-row items-center rounded-2xl border bg-white p-4 active:opacity-90"
              style={[cardShadow, { borderColor: unread ? colors.saffron : colors.line }]}>
              <View className="flex-1 pr-2">
                <View className="flex-row items-center gap-2">
                  <Text numberOfLines={1} className="flex-1 font-body-bold text-[15px] text-sandalwood">
                    {th.subject}
                  </Text>
                  {unread ? <Badge label={S.newReply} tone="vermilion" /> : <Badge label={th.status === 'OPEN' ? S.statusOpen : S.statusClosed} tone={th.status === 'OPEN' ? 'gold' : 'muted'} />}
                </View>
                <Caption className="mt-0.5">
                  {[about, `${th.last_message_by === 'ADMIN' ? S.team : S.you} · ${timeAgoL(th.last_message_at, locale)}`].filter(Boolean).join(' · ')}
                </Caption>
              </View>
              <ChevronRight size={18} color={colors.muted} />
            </Pressable>
          );
        })
      )}
      {settings.data?.helpline_phone ? (
        <Pressable onPress={() => void Linking.openURL(telLink(settings.data!.helpline_phone!)).catch(() => undefined)} className="mt-2 flex-row items-center gap-2 rounded-2xl border border-gold/50 bg-sand px-4 py-3">
          <PhoneCall size={16} color={colors.saffron} />
          <Text className="flex-1 font-body-semibold text-[13px] text-sandalwood">{fmt(S.urgent, { phone: settings.data.helpline_phone })}</Text>
        </Pressable>
      ) : null}
    </Screen>
  );
}
