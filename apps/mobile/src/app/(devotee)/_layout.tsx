import { Redirect, Stack } from 'expo-router';

import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

/** Devotee area: USER (and ADMIN) accounts only. */
export default function DevoteeLayout() {
  const { session, profile } = useAuth();
  if (!session) return <Redirect href="/sign-in" />;
  if (!profile) return <Redirect href="/" />;
  if (!profile.role) return <Redirect href="/role" />;
  if (profile.role === 'PRIEST') return <Redirect href="/leads" />;
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.parchment }, animation: 'slide_from_right' }} />;
}
