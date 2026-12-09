import { localized } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatThread } from '@/components/ChatThread';
import { AppHeader } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { useChatWindow } from '@/hooks/useChatWindow';
import { fetchBooking, fetchPriestPublic } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function DevoteeChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useSignedInUser();
  const { data, error, loading, reload } = useAsync(async () => {
    const booking = await fetchBooking(id);
    const priest = booking?.priest_id ? await fetchPriestPublic(booking.priest_id) : null;
    return { booking, priest };
  }, [id]);

  const b = data?.booking;
  // re-evaluated on booking updates (realtime) and every minute (the 12-hour grace period)
  const open = useChatWindow(id, b ?? null, () => void reload({ silent: true }));
  const name = data?.priest?.full_name ?? t.tracker.panditji;
  const blocked = !!profile?.is_blocked;
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={name} subtitle={b ? `${b.poojas ? localized(b.poojas, 'name', locale) : t.app.pooja} · ${b.booking_code}` : undefined} fallback="/bookings" />
      {loading ? (
        <LoadingView />
      ) : error || !b ? (
        <ErrorView message={error ?? t.common.somethingWrong} onRetry={() => void reload()} />
      ) : (
        <ChatThread
          bookingId={b.id}
          bookingCode={b.booking_code}
          userId={userId}
          counterpartName={name}
          canSend={!blocked && open}
          // closed = the window ended (vs. not opened yet: no Pandit accepted so far)
          closed={!blocked && !open && (!!b.priest_id || b.status === 'COMPLETED' || b.status === 'CANCELLED')}
          lockedReason={blocked ? t.account.blockedTitle : b.priest_id ? t.chat.closedStage : t.chat.opensLater}
        />
      )}
    </View>
  );
}
