import { useEffect, useId, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, RadialGradient, Circle, Stop } from 'react-native-svg';

import { colors } from '@/lib/theme';

const svgId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

interface DiyaProps {
  size?: number;
  /** when false the flame is steady and dimmed (e.g. a completed / cancelled state) */
  lit?: boolean;
  /** loading indicator: the flame first catches from the wick, then keeps flickering */
  igniting?: boolean;
}

/**
 * Glowing, flickering diya used as the "live" status indicator. Pure Animated + SVG so it runs
 * on the native driver without Reanimated worklets.
 */
export function Diya({ size = 28, lit = true, igniting = false }: DiyaProps) {
  const uid = svgId(useId());
  const glow = useRef(new Animated.Value(0)).current;
  const flicker = useRef(new Animated.Value(0)).current;
  const ignite = useRef(new Animated.Value(igniting ? 0 : 1)).current;

  useEffect(() => {
    if (!igniting) return;
    ignite.setValue(0);
    const anim = Animated.sequence([
      Animated.delay(120),
      Animated.spring(ignite, { toValue: 1, friction: 4, tension: 60, useNativeDriver: true }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [igniting, ignite]);

  useEffect(() => {
    if (!lit) {
      glow.setValue(0);
      flicker.setValue(0);
      return;
    }
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0, duration: 1100, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    const flickerLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(flicker, { toValue: 1, duration: 180, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.35, duration: 140, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0.8, duration: 220, useNativeDriver: true }),
        Animated.timing(flicker, { toValue: 0, duration: 260, useNativeDriver: true }),
      ]),
    );
    glowLoop.start();
    flickerLoop.start();
    return () => {
      glowLoop.stop();
      flickerLoop.stop();
    };
  }, [lit, glow, flicker]);

  const haloScale = glow.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.25] });
  const haloOpacity = glow.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] });
  const flameScale = Animated.multiply(flicker.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }), ignite);
  const flameWidth = ignite.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] });
  const flameSkew = flicker.interpolate({ inputRange: [0, 1], outputRange: ['-3deg', '3deg'] });

  const box = size * 1.6;
  return (
    <View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: box,
          height: box,
          opacity: lit ? haloOpacity : 0,
          transform: [{ scale: haloScale }],
        }}>
        <Svg width={box} height={box} viewBox="0 0 100 100">
          <Defs>
            <RadialGradient id={`g${uid}`} cx="50%" cy="45%" r="50%">
              <Stop offset="0" stopColor={colors.gold} stopOpacity={0.9} />
              <Stop offset="0.55" stopColor={colors.saffron} stopOpacity={0.25} />
              <Stop offset="1" stopColor={colors.saffron} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={46} r={50} fill={`url(#g${uid})`} />
        </Svg>
      </Animated.View>
      <View style={{ width: size, height: size }}>
        <Animated.View
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: size,
            height: size * 0.62,
            alignItems: 'center',
            opacity: lit ? 1 : 0.35,
            transform: [
              { translateY: size * 0.31 },
              { scaleY: lit ? flameScale : 1 },
              { scaleX: lit ? flameWidth : 1 },
              { skewX: lit ? flameSkew : '0deg' },
              { translateY: -size * 0.31 },
            ],
          }}>
          <Svg width={size} height={size * 0.62} viewBox="0 0 40 25">
            <Defs>
              <LinearGradient id={`f${uid}`} x1="0" y1="1" x2="0" y2="0">
                <Stop offset="0" stopColor={colors.vermilion} />
                <Stop offset="0.5" stopColor={colors.saffron} />
                <Stop offset="1" stopColor={colors.gold} />
              </LinearGradient>
            </Defs>
            <Path d="M20 1 C25 8 27 14 25 19 C24 22.5 22 24 20 24 C18 24 16 22.5 15 19 C13 14 15 8 20 1 Z" fill={`url(#f${uid})`} />
            <Path d="M20 10 C22 13.5 22.6 16.5 21.6 19 C21.2 20.2 20.6 20.8 20 20.8 C19.4 20.8 18.8 20.2 18.4 19 C17.4 16.5 18 13.5 20 10 Z" fill={colors.sand} />
          </Svg>
        </Animated.View>
        <Svg width={size} height={size * 0.42} viewBox="0 0 40 17" style={{ position: 'absolute', bottom: 0, left: 0 }}>
          <Defs>
            <LinearGradient id={`b${uid}`} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={colors.gold} />
              <Stop offset="1" stopColor={colors.goldDeep} />
            </LinearGradient>
          </Defs>
          <Path d="M2 2 H38 C37 10 30 15 20 15 C10 15 3 10 2 2 Z" fill={`url(#b${uid})`} />
          <Path d="M2 2 H38" stroke={colors.sandalwood} strokeWidth={1.8} strokeLinecap="round" />
        </Svg>
      </View>
    </View>
  );
}

/** Small busy indicator (buttons, inline waits): a diya being lit, on a light disc so it shows on any background. */
export function DiyaSpinner({ size = 16 }: { size?: number }) {
  const box = size * 1.7;
  return (
    <View
      accessibilityRole="progressbar"
      style={{ width: box, height: box, borderRadius: box / 2, backgroundColor: 'rgba(255,255,255,0.92)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <Diya size={size} igniting />
    </View>
  );
}
