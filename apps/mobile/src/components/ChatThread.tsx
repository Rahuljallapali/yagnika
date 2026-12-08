import { formatTimeIST, type Message } from '@yagnika/shared';
import { SendHorizontal } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from './ui/AppText';
import { useInputFont } from './ui/Field';
import { InlineLoader, ErrorView } from './ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchMessages, sendMessage } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors, fontFamily } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

interface ChatThreadProps {
  bookingId: string;
  userId: string;
  counterpartName: string;
  /** messages can be sent once a Pandit is assigned (RLS enforces the same rule) */
  canSend: boolean;
  lockedReason?: string;
}

/** Realtime booking chat between the devotee and the assigned Pandit. */
export function ChatThread({ bookingId, userId, counterpartName, canSend, lockedReason }: ChatThreadProps) {
  const insets = useSafeAreaInsets();
  const { t, fmt } = useI18n();
  const inputFont = useInputFont();
  const { data, error, loading, reload, setData } = useAsync(() => fetchMessages(bookingId), [bookingId]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const append = (m: Message) =>
    setData((prev) => {
      const list = prev ?? [];
      return list.some((x) => x.id === m.id) ? list : [...list, m];
    });

  useRealtime(`chat:${bookingId}`, [{ table: 'messages', event: 'INSERT', filter: `booking_id=eq.${bookingId}` }], (payload) => {
    const m = payload.new as unknown as Message;
    if (m?.id) {
      if (m.sender_id !== userId) haptic.tap();
      append(m);
    }
  });

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setSendError(null);
    try {
      const m = await sendMessage(bookingId, userId, body.slice(0, 2000));
      append(m);
      setDraft('');
      haptic.tap();
    } catch (e) {
      setSendError(errorMessage(e));
    } finally {
      setSending(false);
    }
  };

  const items = useMemo(() => [...(data ?? [])].reverse(), [data]);

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={insets.top + 56}>
      {loading ? (
        <InlineLoader />
      ) : error ? (
        <ErrorView message={error} onRetry={() => void reload()} />
      ) : (
        <FlatList
          inverted
          data={items}
          keyExtractor={(m) => m.id}
          contentContainerStyle={{ padding: 16, flexGrow: 1 }}
          ListEmptyComponent={
            <View style={{ transform: [{ scaleY: -1 }] }} className="items-center px-8 py-16">
              <Text className="text-center font-display-italic text-base text-saffron-dark">ॐ</Text>
              <Text className="mt-2 text-center font-body text-sm text-muted">
                {fmt(t.chatApp.empty, { name: counterpartName })}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const mine = item.sender_id === userId;
            return (
              <View className={`mb-2 max-w-[82%] ${mine ? 'self-end' : 'self-start'}`}>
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
                <Text className={`mt-0.5 font-body text-[10px] text-muted ${mine ? 'text-right' : ''}`}>{formatTimeIST(item.created_at)}</Text>
              </View>
            );
          }}
        />
      )}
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
        {canSend ? (
          <>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder={t.chat.placeholder}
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
              accessibilityLabel={t.chat.send}
              disabled={!draft.trim() || sending}
              onPress={() => void send()}
              style={{
                width: 44,
                height: 44,
                borderRadius: 22,
                backgroundColor: colors.saffron,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: !draft.trim() || sending ? 0.5 : 1,
              }}>
              <SendHorizontal size={20} color={colors.white} />
            </Pressable>
          </>
        ) : (
          <Text className="flex-1 py-3 text-center font-body text-[13px] text-muted">{lockedReason ?? t.tracker.chatClosed}</Text>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}
