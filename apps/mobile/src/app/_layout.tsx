import '@/lib/polyfills';
import '../global.css';

import { Cinzel_500Medium } from '@expo-google-fonts/cinzel/500Medium';
import { Cinzel_700Bold } from '@expo-google-fonts/cinzel/700Bold';
import { NotoSansDevanagari_400Regular } from '@expo-google-fonts/noto-sans-devanagari/400Regular';
import { NotoSansDevanagari_500Medium } from '@expo-google-fonts/noto-sans-devanagari/500Medium';
import { NotoSansDevanagari_600SemiBold } from '@expo-google-fonts/noto-sans-devanagari/600SemiBold';
import { NotoSansDevanagari_700Bold } from '@expo-google-fonts/noto-sans-devanagari/700Bold';
import { NotoSansTelugu_400Regular } from '@expo-google-fonts/noto-sans-telugu/400Regular';
import { NotoSansTelugu_500Medium } from '@expo-google-fonts/noto-sans-telugu/500Medium';
import { NotoSansTelugu_600SemiBold } from '@expo-google-fonts/noto-sans-telugu/600SemiBold';
import { NotoSansTelugu_700Bold } from '@expo-google-fonts/noto-sans-telugu/700Bold';
import { PlayfairDisplay_400Regular_Italic } from '@expo-google-fonts/playfair-display/400Regular_Italic';
import { PlayfairDisplay_700Bold } from '@expo-google-fonts/playfair-display/700Bold';
import { PlusJakartaSans_400Regular } from '@expo-google-fonts/plus-jakarta-sans/400Regular';
import { PlusJakartaSans_500Medium } from '@expo-google-fonts/plus-jakarta-sans/500Medium';
import { PlusJakartaSans_600SemiBold } from '@expo-google-fonts/plus-jakarta-sans/600SemiBold';
import { PlusJakartaSans_700Bold } from '@expo-google-fonts/plus-jakarta-sans/700Bold';
import { useFonts } from 'expo-font';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AnimatedSplash } from '@/components/brand/AnimatedSplash';
import { ConfigMissing } from '@/components/ConfigMissing';
import { LanguageSync } from '@/components/LanguageSync';
import { PushSync } from '@/components/PushSync';
import { isConfigured } from '@/lib/env';
import { installGlobalErrorHandler, reportAppError } from '@/lib/errorReport';
import { colors } from '@/lib/theme';
import { AuthProvider, useAuth } from '@/providers/AuthProvider';
import { I18nProvider, useI18n } from '@/providers/I18nProvider';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
installGlobalErrorHandler();

/** Shown when a screen crashes (outside the providers, so plain English); the error is reported. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => {
    reportAppError(error, 'Screen error');
  }, [error]);
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.parchment }}>
      <Text style={{ fontSize: 44, color: colors.gold }}>ॐ</Text>
      <Text style={{ marginTop: 12, fontSize: 20, fontWeight: '700', color: colors.sandalwood, textAlign: 'center' }}>Something went wrong</Text>
      <Text style={{ marginTop: 8, fontSize: 15, color: colors.sandalwoodSoft, textAlign: 'center' }}>
        Please try again. If it keeps happening, contact Yagnika support.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={{ marginTop: 20, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 999, backgroundColor: colors.saffron }}>
        <Text style={{ color: colors.white, fontWeight: '700', fontSize: 15 }}>Try again</Text>
      </Pressable>
    </View>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Cinzel_500Medium,
    Cinzel_700Bold,
    PlayfairDisplay_400Regular_Italic,
    PlayfairDisplay_700Bold,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    // Telugu / Hindi text (see components/ui/AppText.tsx)
    NotoSansTelugu_400Regular,
    NotoSansTelugu_500Medium,
    NotoSansTelugu_600SemiBold,
    NotoSansTelugu_700Bold,
    NotoSansDevanagari_400Regular,
    NotoSansDevanagari_500Medium,
    NotoSansDevanagari_600SemiBold,
    NotoSansDevanagari_700Bold,
  });

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.parchment }}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        <I18nProvider>
          {isConfigured ? (
            <AuthProvider>
              <LanguageSync />
              <PushSync />
              <RootNavigator fontsReady={fontsLoaded || !!fontError} />
            </AuthProvider>
          ) : (
            <ConfigMissing />
          )}
        </I18nProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator({ fontsReady }: { fontsReady: boolean }) {
  const { initialized, session, profile } = useAuth();
  const { ready: languageReady } = useI18n();
  const [splashDone, setSplashDone] = useState(false);
  const onSplashFinished = useCallback(() => setSplashDone(true), []);
  const role = profile?.role ?? null;
  const signedIn = !!session;

  return (
    <>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.parchment },
          animation: 'slide_from_right',
        }}>
        <Stack.Screen name="index" options={{ animation: 'fade' }} />
        <Stack.Screen name="language" options={{ animation: 'fade' }} />
        <Stack.Protected guard={!signedIn}>
          <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !!profile && !role}>
          <Stack.Screen name="role" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && (role === 'USER' || role === 'ADMIN')}>
          <Stack.Screen name="(devotee)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && role === 'PRIEST'}>
          <Stack.Screen name="(priest)" options={{ animation: 'fade' }} />
        </Stack.Protected>
        <Stack.Protected guard={signedIn && !!role}>
          <Stack.Screen name="support/index" />
          <Stack.Screen name="support/new" />
          <Stack.Screen name="support/[id]" />
        </Stack.Protected>
        <Stack.Screen name="auth/callback" options={{ animation: 'none' }} />
        <Stack.Screen name="payment-complete" options={{ animation: 'none' }} />
        <Stack.Screen name="delete-account" />
        <Stack.Screen name="goodbye" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      {!splashDone ? <AnimatedSplash ready={fontsReady && initialized && languageReady} onFinished={onSplashFinished} /> : null}
    </>
  );
}
