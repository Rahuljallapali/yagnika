import { contactUnlocked, localized } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatThread } from '@/components/ChatThread';
import { AppHeader } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { fetchBooking, fetchBookingContact } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

export default function PriestChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { userId, profile } = useSignedInUser();
  const { data, error, loading, reload } = useAsync(async () => {
    const booking = await fetchBooking(id);
    const open = !!booking && booking.priest_id === userId && contactUnlocked(booking.status);
    const contact = open ? await fetchBookingContact(id) : null;
    return { booking, contact };
  }, [id, userId]);

  const b = data?.booking;
  const name = data?.contact?.name ?? t.priest.devoteeFallback;
  const blocked = !!profile?.is_blocked;
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={name} subtitle={b ? `${b.poojas ? localized(b.poojas, 'name', locale) : t.app.pooja} · ${b.booking_code}` : undefined} fallback="/jobs" />
      {loading ? (
        <LoadingView />
      ) : error || !b ? (
        <ErrorView message={error ?? t.common.somethingWrong} onRetry={() => void reload()} />
      ) : (
        <ChatThread
          bookingId={b.id}
          userId={userId}
          counterpartName={name}
          canSend={!blocked && b.priest_id === userId && contactUnlocked(b.status)}
          lockedReason={blocked ? t.account.blockedTitle : t.chatApp.assignedOnly}
        />
      )}
    </View>
  );
}
