import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

/** Entry gate: routes to sign-in, role selection or the role's home. */
export default function Index() {
  const { initialized, session, profile, profileLoading, profileError, refreshProfile, signOut } = useAuth();

  if (!initialized) return <View style={{ flex: 1, backgroundColor: colors.parchment }} />;
  if (!session) return <Redirect href="/sign-in" />;

  if (profileError && !profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: 24 }}>
        <ErrorView message={profileError} onRetry={() => void refreshProfile()} />
        <Button title="Sign out" variant="ghost" onPress={() => void signOut()} />
      </View>
    );
  }
  if (profileLoading || !profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment }}>
        <LoadingView label="Preparing your space…" />
      </View>
    );
  }
  if (!profile.role) return <Redirect href="/role" />;
  if (profile.role === 'PRIEST') return <Redirect href="/leads" />;
  return <Redirect href="/home" />;
}
