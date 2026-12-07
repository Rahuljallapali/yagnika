import { brand, logoMark } from '@yagnika/shared';
import { useId } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { colors, fontFamily } from '@/lib/theme';

/** SVG ids must be plain identifiers; React's useId() contains colons. */
const svgId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '');

/** The Yagnika diya mark, rendered from the exact shared geometry so it matches every platform. */
export function LogoMark({ size = 40 }: { size?: number }) {
  const uid = svgId(useId());
  const halo = `halo${uid}`;
  const flame = `flame${uid}`;
  const bowl = `bowl${uid}`;
  const [f0, f1, f2] = logoMark.flameGradient;
  const [b0, b1] = logoMark.bowlGradient;
  return (
    <Svg width={size} height={size} viewBox={logoMark.viewBox} accessibilityLabel={brand.name}>
      <Defs>
        <RadialGradient id={halo} cx="50%" cy="38%" r="55%">
          <Stop offset="0" stopColor={logoMark.halo.color} stopOpacity={0.95} />
          <Stop offset="1" stopColor={logoMark.halo.color} stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id={flame} x1="0" y1="1" x2="0" y2="0">
          <Stop offset="0" stopColor={f0} />
          <Stop offset="0.45" stopColor={f1} />
          <Stop offset="1" stopColor={f2} />
        </LinearGradient>
        <LinearGradient id={bowl} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={b0} />
          <Stop offset="1" stopColor={b1} />
        </LinearGradient>
      </Defs>
      <Circle cx={logoMark.halo.cx} cy={logoMark.halo.cy} r={logoMark.halo.r} fill={`url(#${halo})`} />
      <Circle
        cx={logoMark.ring.cx}
        cy={logoMark.ring.cy}
        r={logoMark.ring.r}
        fill="none"
        stroke={logoMark.ring.stroke}
        strokeWidth={logoMark.ring.strokeWidth}
        strokeDasharray={logoMark.ring.dasharray}
        strokeLinecap="round"
      />
      <Path d={logoMark.flame} fill={`url(#${flame})`} />
      <Path d={logoMark.flameCore} fill={logoMark.flameCoreColor} />
      <Rect
        x={logoMark.wick.x}
        y={logoMark.wick.y}
        width={logoMark.wick.width}
        height={logoMark.wick.height}
        rx={logoMark.wick.rx}
        fill={logoMark.wick.color}
      />
      <Path d={logoMark.bowl} fill={`url(#${bowl})`} />
      <Path d={logoMark.rim} stroke={logoMark.rimColor} strokeWidth={2.5} strokeLinecap="round" />
      {logoMark.petals.map((p) => (
        <Path key={p.d} d={p.d} fill={p.color} />
      ))}
    </Svg>
  );
}

/** Mark + "YAGNIKA" wordmark (+ optional tagline) for headers and the splash. */
export function Logo({ size = 36, tagline = false, light = false }: { size?: number; tagline?: boolean; light?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: size * 0.28 }}>
      <LogoMark size={size} />
      <View>
        <Text
          style={{
            fontFamily: fontFamily.heading,
            fontSize: size * 0.56,
            letterSpacing: size * 0.08,
            color: light ? colors.sand : colors.sandalwood,
          }}>
          YAGNIKA
        </Text>
        {tagline ? (
          <Text
            style={{
              fontFamily: fontFamily.bodySemibold,
              fontSize: Math.max(9, size * 0.2),
              letterSpacing: 1.4,
              color: light ? colors.sandDeep : colors.vermilion,
              textTransform: 'uppercase',
            }}>
            {brand.tagline.replace(/\.$/, '')}
          </Text>
        ) : null}
      </View>
    </View>
  );
}
