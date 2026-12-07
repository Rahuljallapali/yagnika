import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LogoMark } from './brand/Logo';
import { missingEnv } from '@/lib/env';
import { colors } from '@/lib/theme';

/** Shown instead of the app when the Supabase env vars were not provided at bundle time. */
export function ConfigMissing() {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.parchment }}
      contentContainerStyle={{ padding: 24, paddingTop: insets.top + 40, alignItems: 'center' }}>
      <LogoMark size={96} />
      <Text style={{ fontSize: 22, fontWeight: '700', color: colors.sandalwood, marginTop: 16 }}>Configuration needed</Text>
      <Text style={{ fontSize: 15, color: colors.ink, textAlign: 'center', marginTop: 10, lineHeight: 22 }}>
        This build of Yagnika does not know which Supabase project to use. Create apps/mobile/.env from .env.example, set the
        values below, then restart Expo with a cleared cache (npx expo start -c).
      </Text>
      <View style={{ marginTop: 18, alignSelf: 'stretch', backgroundColor: colors.sand, borderRadius: 14, padding: 16, borderWidth: 1, borderColor: colors.line }}>
        {missingEnv.map((name) => (
          <Text key={name} style={{ fontFamily: 'monospace', color: colors.vermilion, fontSize: 13, marginVertical: 3 }}>
            {name}
          </Text>
        ))}
      </View>
      <Text style={{ fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 14, lineHeight: 19 }}>
        On a physical phone, EXPO_PUBLIC_SUPABASE_URL must be your computer’s LAN address, e.g. http://192.168.1.10:54321.
      </Text>
    </ScrollView>
  );
}
