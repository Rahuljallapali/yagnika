import { memo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors } from '@/lib/theme';

interface MandalaProps {
  size: number;
  color?: string;
  opacity?: number;
  style?: StyleProp<ViewStyle>;
  /** number of petals in the outer ring */
  petals?: number;
}

/** Lotus-petal ring: a pointed petal path rotated around the centre. */
function petalRing(count: number, inner: number, outer: number, width: number) {
  const paths: string[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const px = -sa;
    const py = ca;
    const mid = (inner + outer) / 2;
    const bx = 100 + ca * inner;
    const by = 100 + sa * inner;
    const tx = 100 + ca * outer;
    const ty = 100 + sa * outer;
    const c1x = 100 + ca * mid + px * width;
    const c1y = 100 + sa * mid + py * width;
    const c2x = 100 + ca * mid - px * width;
    const c2y = 100 + sa * mid - py * width;
    paths.push(
      `M${bx.toFixed(2)} ${by.toFixed(2)} Q${c1x.toFixed(2)} ${c1y.toFixed(2)} ${tx.toFixed(2)} ${ty.toFixed(2)} Q${c2x.toFixed(2)} ${c2y.toFixed(2)} ${bx.toFixed(2)} ${by.toFixed(2)}Z`,
    );
  }
  return paths.join(' ');
}

function dots(count: number, radius: number) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2;
    return { x: 100 + Math.cos(a) * radius, y: 100 + Math.sin(a) * radius };
  });
}

/** Subtle sacred-geometry watermark drawn entirely in SVG. */
export const Mandala = memo(function Mandala({ size, color = colors.gold, opacity = 0.12, style, petals = 16 }: MandalaProps) {
  const outer = petalRing(petals, 62, 96, 10);
  const middle = petalRing(Math.round(petals / 2), 36, 62, 11);
  const inner = petalRing(8, 14, 34, 7);
  return (
    <View pointerEvents="none" style={[{ width: size, height: size, opacity }, style]}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <G fill="none" stroke={color} strokeWidth={1.1}>
          <Circle cx={100} cy={100} r={98} />
          <Circle cx={100} cy={100} r={62} />
          <Circle cx={100} cy={100} r={36} />
          <Path d={outer} />
          <Path d={middle} />
          <Path d={inner} />
        </G>
        <G fill={color}>
          {dots(petals * 2, 99).map((d, i) => (
            <Circle key={`o${i}`} cx={d.x} cy={d.y} r={1.3} />
          ))}
          {dots(petals, 66).map((d, i) => (
            <Circle key={`m${i}`} cx={d.x} cy={d.y} r={1.6} />
          ))}
          <Circle cx={100} cy={100} r={6} />
        </G>
      </Svg>
    </View>
  );
});
