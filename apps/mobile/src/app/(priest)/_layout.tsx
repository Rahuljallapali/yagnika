import { Redirect, Stack } from 'expo-router';

import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { PriestProvider } from '@/providers/PriestProvider';

/** Pandit area: PRIEST accounts only. */
export default function PriestLayout() {
  const { session, profile, userId } = useAuth();
  if (!session || !userId) return <Redirect href="/sign-in" />;
  if (!profile) return <Redirect href="/" />;
  if (!profile.role) return <Redirect href="/role" />;
  if (profile.role !== 'PRIEST') return <Redirect href="/home" />;
  return (
    <PriestProvider userId={userId}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.parchment }, animation: 'slide_from_right' }} />
    </PriestProvider>
  );
}
