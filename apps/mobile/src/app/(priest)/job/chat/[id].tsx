import { contactUnlocked } from '@yagnika/shared';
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

export default function PriestChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { userId } = useSignedInUser();
  const { data, error, loading, reload } = useAsync(async () => {
    const booking = await fetchBooking(id);
    const open = !!booking && booking.priest_id === userId && contactUnlocked(booking.status);
    const contact = open ? await fetchBookingContact(id) : null;
    return { booking, contact };
  }, [id, userId]);

  const b = data?.booking;
  const name = data?.contact?.name ?? 'Devotee';
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={name} subtitle={b ? `${b.poojas?.name ?? 'Pooja'} · ${b.booking_code}` : undefined} fallback="/jobs" />
      {loading ? (
        <LoadingView />
      ) : error || !b ? (
        <ErrorView message={error ?? 'Booking not found.'} onRetry={() => void reload()} />
      ) : (
        <ChatThread
          bookingId={b.id}
          userId={userId}
          counterpartName={name}
          canSend={b.priest_id === userId && contactUnlocked(b.status)}
          lockedReason="Chat is available while this booking is assigned to you."
        />
      )}
    </View>
  );
}
