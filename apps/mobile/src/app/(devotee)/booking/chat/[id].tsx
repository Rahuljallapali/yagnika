import { contactUnlocked } from '@yagnika/shared';
import { useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ChatThread } from '@/components/ChatThread';
import { AppHeader } from '@/components/ui/Screen';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { useAsync } from '@/hooks/useAsync';
import { fetchBooking, fetchPriestPublic } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';

export default function DevoteeChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { userId } = useSignedInUser();
  const { data, error, loading, reload } = useAsync(async () => {
    const booking = await fetchBooking(id);
    const priest = booking?.priest_id ? await fetchPriestPublic(booking.priest_id) : null;
    return { booking, priest };
  }, [id]);

  const name = data?.priest?.full_name ?? 'Panditji';
  const b = data?.booking;
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
      <AppHeader title={name} subtitle={b ? `${b.poojas?.name ?? 'Pooja'} · ${b.booking_code}` : undefined} fallback="/bookings" />
      {loading ? (
        <LoadingView />
      ) : error || !b ? (
        <ErrorView message={error ?? 'Booking not found.'} onRetry={() => void reload()} />
      ) : (
        <ChatThread
          bookingId={b.id}
          userId={userId}
          counterpartName={name}
          canSend={!!b.priest_id && contactUnlocked(b.status)}
          lockedReason="Chat opens once a Pandit accepts your booking."
        />
      )}
    </View>
  );
}
