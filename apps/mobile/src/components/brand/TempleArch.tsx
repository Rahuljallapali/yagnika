import { useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { cardShadow, colors } from '@/lib/theme';

interface TempleArchCardProps {
  children: ReactNode;
  background?: string;
  border?: string;
  /** height of the arched crown in px */
  crown?: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/** Ogee "temple gateway" crown: shoulders on both sides rising to a pointed finial at the centre. */
function archPath(w: number, h: number) {
  const c = w / 2;
  const shoulder = h * 0.55;
  const span = Math.min(56, w * 0.18);
  return [
    `M1 ${h}`,
    `L1 ${shoulder + 8}`,
    `Q1 ${shoulder} 9 ${shoulder}`,
    `L${c - span} ${shoulder}`,
    `C${c - span * 0.45} ${shoulder} ${c - span * 0.28} ${h * 0.18} ${c} 2`,
    `C${c + span * 0.28} ${h * 0.18} ${c + span * 0.45} ${shoulder} ${c + span} ${shoulder}`,
    `L${w - 9} ${shoulder}`,
    `Q${w - 1} ${shoulder} ${w - 1} ${shoulder + 8}`,
    `L${w - 1} ${h}`,
  ].join(' ');
}

/** Card framed with a temple-arch crown — used for hero content like the Panchang. */
export function TempleArchCard({
  children,
  background = colors.sand,
  border = colors.gold,
  crown = 26,
  style,
  contentStyle,
}: TempleArchCardProps) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  return (
    <View style={[{ ...cardShadow }, style]} onLayout={onLayout}>
      <View style={{ height: crown }}>
        {width > 0 ? (
          <Svg width={width} height={crown + 1}>
            <Path d={`${archPath(width, crown)} Z`} fill={background} />
            <Path d={archPath(width, crown)} fill="none" stroke={border} strokeWidth={1.5} />
            <Circle cx={width / 2} cy={3} r={2.6} fill={colors.saffron} />
          </Svg>
        ) : null}
      </View>
      <View
        style={[
          {
            backgroundColor: background,
            borderColor: border,
            borderLeftWidth: 1.5,
            borderRightWidth: 1.5,
            borderBottomWidth: 1.5,
            borderBottomLeftRadius: 18,
            borderBottomRightRadius: 18,
            marginTop: -1,
            padding: 16,
            paddingTop: 6,
            overflow: 'hidden',
          },
          contentStyle,
        ]}>
        {children}
      </View>
    </View>
  );
}
