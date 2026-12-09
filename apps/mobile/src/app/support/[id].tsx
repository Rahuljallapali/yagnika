import { formatTimeIST, type SupportMessage } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { SendHorizontal } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/AppText';
import { useInputFont } from '@/components/ui/Field';
import { AppHeader } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { formatShortDateL } from '@/i18n/format';
import { fetchSupportMessages, fetchSupportThread, markSupportRead, sendSupportMessage } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors, fontFamily } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** One support conversation with the Yagnika team, live (Realtime on support_messages / threads). */
export default function SupportThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, fmt, locale } = useI18n();
  const S = t.support;
  const insets = useSafeAreaInsets();
  const inputFont = useInputFont();
  const { userId } = useSignedInUser();
  const thread = useAsync(() => fetchSupportThread(id), [id]);
  const messages = useAsync(() => fetchSupportMessages(id), [id]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const append = (m: SupportMessage) =>
    messages.setData((prev) => {
      const list = prev ?? [];
      return list.some((x) => x.id === m.id) ? list : [...list, m];
    });

  // Opening the thread (and every new reply while it is open) marks it read.
  useEffect(() => {
    void markSupportRead(id).catch(() => undefined);
  }, [id, messages.data?.length]);

  useRealtime(`support-msgs:${id}`, [{ table: 'support_messages', event: 'INSERT', filter: `thread_id=eq.${id}` }], (payload) => {
    const m = payload.new as unknown as SupportMessage;
    if (m?.id) {
      if (m.from_admin) haptic.tap();
      append(m);
    }
  });
  useRealtime(`support-thread:${id}`, [{ table: 'support_threads', event: 'UPDATE', filter: `id=eq.${id}` }], () => void thread.reload({ silent: true }));

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      append(await sendSupportMessage(id, body.slice(0, 2000)));
      setDraft('');
      haptic.tap();
      void thread.reload({ silent: true });
    } catch (e) {
      setSendError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const th = thread.data;
  const items = useMemo(() => [...(messages.data ?? [])].reverse(), [messages.data]);
  const onlyMine = (messages.data ?? []).every((m) => !m.from_admin);
  const about = th?.bookings ? fmt(S.aboutBooking, { code: th.bookings.booking_code }) : th?.samagri_orders ? fmt(S.aboutOrder, { code: th.samagri_orders.order_code }) : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={th?.subject ?? S.title} subtitle={about ?? S.team} fallback="/support" />
      {thread.loading || messages.loading ? (
        <LoadingView />
      ) : thread.error || messages.error || !th ? (
        <ErrorView message={thread.error ?? messages.error ?? S.notFound} onRetry={() => void Promise.all([thread.reload(), messages.reload()])} />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 56}>
          <FlatList
            inverted
            data={items}
            keyExtractor={(m) => String(m.id)}
            contentContainerStyle={{ padding: 16, flexGrow: 1 }}
            ListHeaderComponent={
              onlyMine ? (
                <View className="mb-3 items-center px-6">
                  <Text className="text-center font-body text-[12px] leading-[18px] text-muted">{S.waiting}</Text>
                </View>
              ) : undefined
            }
            renderItem={({ item }) => {
              const mine = !item.from_admin && item.sender_id === userId;
              return (
                <View className={`mb-2 max-w-[84%] ${mine ? 'self-end' : 'self-start'}`}>
                  {!mine ? <Text className="mb-0.5 font-body-bold text-[11px] text-saffron-dark">{S.team}</Text> : null}
                  <View
                    className="rounded-2xl px-3.5 py-2.5"
                    style={{
                      backgroundColor: mine ? colors.saffron : colors.white,
                      borderWidth: mine ? 0 : 1,
                      borderColor: colors.line,
                      borderBottomRightRadius: mine ? 6 : 18,
                      borderBottomLeftRadius: mine ? 18 : 6,
                    }}>
                    <Text style={{ fontFamily: fontFamily.body, fontSize: 15, lineHeight: 21, color: mine ? colors.white : colors.ink }}>{item.body}</Text>
                  </View>
                  <Text className={`mt-0.5 font-body text-[10px] text-muted ${mine ? 'text-right' : ''}`}>
                    {formatShortDateL(item.created_at, locale)} · {formatTimeIST(item.created_at)}
                  </Text>
                </View>
              );
            }}
          />
          {th.status === 'CLOSED' ? <Text className="px-4 pb-1 text-center font-body text-xs text-muted">{S.closedNote}</Text> : null}
          {sendError ? <Text className="px-4 pb-1 font-body-medium text-xs text-danger">{sendError}</Text> : null}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-end',
              gap: 8,
              paddingHorizontal: 12,
              paddingTop: 8,
              paddingBottom: Math.max(insets.bottom, 10),
              borderTopWidth: 1,
              borderTopColor: colors.line,
              backgroundColor: colors.parchment,
            }}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={S.replyPlaceholder}
              placeholderTextColor={colors.muted}
              multiline
              maxLength={2000}
              style={{
                flex: 1,
                maxHeight: 120,
                minHeight: 44,
                borderRadius: 22,
                borderWidth: 1,
                borderColor: colors.line,
                backgroundColor: colors.white,
                paddingHorizontal: 16,
                paddingTop: 11,
                paddingBottom: 11,
                fontFamily: inputFont,
                fontSize: 15,
                color: colors.ink,
              }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={S.send}
              disabled={!draft.trim() || sending}
              onPress={() => void send()}
              style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.saffron, alignItems: 'center', justifyContent: 'center', opacity: !draft.trim() || sending ? 0.5 : 1 }}>
              <SendHorizontal size={20} color={colors.white} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
