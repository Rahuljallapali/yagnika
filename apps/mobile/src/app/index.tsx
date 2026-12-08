import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/** Entry gate: first-run language → sign-in → role selection → the role's home. */
export default function Index() {
  const { initialized, session, profile, profileLoading, profileError, refreshProfile, signOut } = useAuth();
  const { t, ready, chosen } = useI18n();

  if (!initialized || !ready) return <View style={{ flex: 1, backgroundColor: colors.parchment }} />;
  if (!chosen) return <Redirect href="/language" />;
  if (!session) return <Redirect href="/sign-in" />;

  if (profileError && !profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: 24 }}>
        <ErrorView message={profileError} onRetry={() => void refreshProfile()} />
        <Button title={t.app.signOut} variant="ghost" onPress={() => void signOut()} />
      </View>
    );
  }
  if (profileLoading || !profile) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.parchment }}>
        <LoadingView label={t.app.preparing} />
      </View>
    );
  }
  if (!profile.role) return <Redirect href="/role" />;
  if (profile.role === 'PRIEST') return <Redirect href="/leads" />;
  return <Redirect href="/home" />;
}
