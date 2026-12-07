import { View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { colors } from '@/lib/theme';

/** Decorative divider: hairlines flanking a small lotus bud. */
export function OrnateDivider({ style, color = colors.gold }: { style?: StyleProp<ViewStyle>; color?: string }) {
  return (
    <View style={[{ flexDirection: 'row', alignItems: 'center', marginVertical: 14 }, style]}>
      <View style={{ flex: 1, height: 1, backgroundColor: color, opacity: 0.55 }} />
      <Svg width={46} height={16} viewBox="0 0 46 16">
        <Circle cx={4} cy={8} r={1.6} fill={color} />
        <Path d="M23 1 C27 5 27 10 23 15 C19 10 19 5 23 1 Z" fill={colors.saffron} />
        <Path d="M23 15 C17 14 13 11 11 7 C16 7 20 10 23 15 Z" fill={color} />
        <Path d="M23 15 C29 14 33 11 35 7 C30 7 26 10 23 15 Z" fill={color} />
        <Circle cx={42} cy={8} r={1.6} fill={color} />
      </Svg>
      <View style={{ flex: 1, height: 1, backgroundColor: color, opacity: 0.55 }} />
    </View>
  );
}
