import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ErrorView, LoadingView } from '@/components/ui/States';
import { exchangeCodeOnce } from '@/lib/auth';
import { authErrorMessage } from '@/lib/errors';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Deep-link landing for yagnika://auth/callback. Normally the in-app browser session hands the
 * URL back to signInWithGoogle(); on some Android launchers the link opens the app directly,
 * so this route can finish the PKCE exchange itself (the exchange is de-duplicated).
 */
export default function AuthCallback() {
  const params = useLocalSearchParams<{ code?: string; error?: string; error_description?: string }>();
  const { session } = useAuth();
  const { t } = useI18n();
  const [error, setError] = useState<string | null>(params.error_description ?? params.error ?? null);

  useEffect(() => {
    if (session || !params.code || error) return;
    exchangeCodeOnce(params.code).catch((e) => setError(authErrorMessage(e, 'google')));
  }, [params.code, session, error]);

  if (session) return <Redirect href="/" />;
  if (!params.code && !error) return <Redirect href="/sign-in" />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment, justifyContent: 'center', padding: 24 }}>
      {error ? (
        <>
          <ErrorView message={error} />
          <Button title={t.app.backToSignIn} variant="outline" onPress={() => router.replace('/sign-in')} />
        </>
      ) : (
        <LoadingView label={t.app.completingSignIn} />
      )}
    </View>
  );
}
