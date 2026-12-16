import { CALENDAR_SYMBOLS, THORANAM_UNIT, type CalendarSymbol, type SymbolShape } from '@yagnika/shared';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';

function Shape({ s }: { s: SymbolShape }) {
  const paint = {
    fill: s.fill ?? 'none',
    stroke: s.stroke,
    strokeWidth: s.stroke ? (s.w ?? 1) : undefined,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    opacity: s.o,
  };
  if (s.k === 'path') return <Path d={s.d} {...paint} />;
  if (s.k === 'circle') return <Circle cx={s.cx} cy={s.cy} r={s.r} {...paint} />;
  return <Ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...paint} />;
}

/** A traditional calendar symbol (full moon, namam, diya, kite …), drawn from the shared shapes. */
export function SymbolIcon({ symbol, size = 18 }: { symbol: CalendarSymbol; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      {CALENDAR_SYMBOLS[symbol].map((s, i) => (
        <Shape key={i} s={s} />
      ))}
    </Svg>
  );
}

const UNIT_W = 28;
const UNITS = 18; // wide enough for any phone; the extra is clipped

/** Mango-leaf and marigold thoranam strung across the top of a month. */
export function Thoranam() {
  return (
    <View style={{ height: 26, overflow: 'hidden' }} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={UNIT_W * UNITS} height={26} viewBox={`0 0 ${24 * UNITS} 22`}>
        {Array.from({ length: UNITS }, (_, u) => (
          <G key={u} x={u * 24}>
            {THORANAM_UNIT.map((s, i) => (
              <Shape key={i} s={s} />
            ))}
          </G>
        ))}
      </Svg>
    </View>
  );
}
