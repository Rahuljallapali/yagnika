import { brand } from '@yagnika/shared';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { LogoMark } from './Logo';
import { Mandala } from './Mandala';
import { colors } from '@/lib/theme';

const MIN_VISIBLE_MS = 1400;

/**
 * In-app animated splash: takes over from the native splash (same parchment + mark), shows the
 * Vedic mantra while fonts and the stored session load, then fades away.
 * Text uses system fonts because the brand fonts may still be loading.
 */
export function AnimatedSplash({ ready, onFinished }: { ready: boolean; onFinished: () => void }) {
  const [mountedAt] = useState(() => Date.now());
  const intro = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => undefined);
    Animated.timing(intro, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [intro, spin]);

  useEffect(() => {
    if (!ready) return;
    const delay = Math.max(0, MIN_VISIBLE_MS - (Date.now() - mountedAt));
    const t = setTimeout(() => {
      Animated.timing(fade, { toValue: 0, duration: 450, useNativeDriver: true }).start(({ finished }) => {
        if (finished) onFinished();
      });
    }, delay);
    return () => clearTimeout(t);
  }, [ready, mountedAt, fade, onFinished]);

  const scale = intro.interpolate({ inputRange: [0, 1], outputRange: [0.82, 1] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const textOpacity = intro.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0, 1] });

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, { opacity: fade }]} pointerEvents={ready ? 'none' : 'auto'}>
      <Animated.View style={{ position: 'absolute', transform: [{ rotate }] }}>
        <Mandala size={420} opacity={0.16} petals={20} />
      </Animated.View>
      <Animated.View style={{ transform: [{ scale }], opacity: intro }}>
        <LogoMark size={150} />
      </Animated.View>
      <Animated.View style={{ opacity: textOpacity, alignItems: 'center', marginTop: 18, paddingHorizontal: 32 }}>
        <Text style={styles.name}>{brand.name.toUpperCase()}</Text>
        <Text style={styles.devanagari}>{brand.nameDevanagari}</Text>
        <View style={styles.rule} />
        <Text style={styles.mantra}>{brand.mantra}</Text>
        <Text style={styles.translit}>{brand.mantraTransliteration}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: colors.parchment, alignItems: 'center', justifyContent: 'center', zIndex: 100 },
  name: { fontSize: 28, letterSpacing: 8, color: colors.sandalwood, fontWeight: '700', fontFamily: 'serif' },
  devanagari: { fontSize: 18, color: colors.vermilion, marginTop: 2 },
  rule: { width: 120, height: 1, backgroundColor: colors.gold, marginVertical: 14 },
  mantra: { fontSize: 20, color: colors.saffronDark, textAlign: 'center' },
  translit: { fontSize: 13, color: colors.sandalwoodSoft, fontStyle: 'italic', marginTop: 6, textAlign: 'center' },
});
