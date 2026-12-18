import { monthGrid, shiftMonth, type Locale } from '@yagnika/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './AppText';
import { dayShortL, monthNameL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

/**
 * Month calendar (Sunday-first) for picking a date. Dates outside [min, max] are disabled.
 * `renderDay` can add a tiny line under the day number (e.g. a tithi); `dayTone` highlights a day.
 */
export function MonthCalendar({
  value,
  onChange,
  min,
  max,
  locale,
  labels,
  renderDay,
  dayTone,
  onViewChange,
}: {
  value: string | null;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  locale: Locale;
  labels: { prev: string; next: string };
  renderDay?: (iso: string) => ReactNode;
  dayTone?: (iso: string) => 'festival' | 'muted' | null;
  /** Called with the month now shown after the arrows are used */
  onViewChange?: (view: { year: number; month: number }) => void;
}) {
  const [view, setView] = useState(() => shiftMonth(value ?? min ?? new Date().toISOString().slice(0, 10), 0));
  const ym = (v: { year: number; month: number }) => v.year * 12 + v.month;
  const canPrev = !min || ym(view) > ym(shiftMonth(min, 0));
  const canNext = !max || ym(view) < ym(shiftMonth(max, 0));
  const go = (delta: number) => {
    haptic.tap();
    const next = shiftMonth(`${view.year}-${String(view.month).padStart(2, '0')}-01`, delta);
    setView(next);
    onViewChange?.(next);
  };
  const weeks = monthGrid(view.year, view.month);

  return (
    <View className="rounded-2xl border border-line bg-white p-3">
      <View className="mb-2 flex-row items-center justify-between">
        <Pressable onPress={() => go(-1)} disabled={!canPrev} accessibilityRole="button" accessibilityLabel={labels.prev} hitSlop={10} className="h-9 w-9 items-center justify-center rounded-full" style={{ opacity: canPrev ? 1 : 0.25 }}>
          <ChevronLeft size={22} color={colors.sandalwood} />
        </Pressable>
        <Text className="font-heading text-[17px] text-sandalwood" accessibilityLiveRegion="polite">
          {monthNameL(view.month - 1, locale)} {view.year}
        </Text>
        <Pressable onPress={() => go(1)} disabled={!canNext} accessibilityRole="button" accessibilityLabel={labels.next} hitSlop={10} className="h-9 w-9 items-center justify-center rounded-full" style={{ opacity: canNext ? 1 : 0.25 }}>
          <ChevronRight size={22} color={colors.sandalwood} />
        </Pressable>
      </View>
      <View className="flex-row">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <Text key={d} className="flex-1 pb-1 text-center font-body-semibold text-[11px]" style={{ color: d === 0 ? colors.danger : colors.goldDeep }}>
            {dayShortL(d, locale)}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} className="flex-row">
          {week.map((iso, i) => {
            if (!iso) return <View key={i} className="m-[2px] flex-1" />;
            const disabled = (!!min && iso < min) || (!!max && iso > max);
            const selected = iso === value;
            const tone = !disabled && !selected ? dayTone?.(iso) : null;
            const festival = tone === 'festival';
            const muted = tone === 'muted';
            return (
              <Pressable
                key={iso}
                disabled={disabled}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={iso}
                onPress={() => {
                  haptic.tap();
                  onChange(iso);
                }}
                className="m-[2px] min-h-[44px] flex-1 items-center justify-center rounded-xl border px-[1px] py-1"
                style={{
                  borderColor: selected ? colors.saffron : festival ? colors.gold : disabled || muted ? 'transparent' : colors.line,
                  backgroundColor: selected ? colors.saffron : festival ? '#FFF7E0' : muted ? '#EFEAE0' : colors.white,
                }}>
                <Text className="font-body-bold text-[15px]" style={{ color: selected ? colors.white : disabled ? '#D6D3D1' : muted ? colors.muted : i === 0 ? colors.danger : colors.sandalwood }}>
                  {Number(iso.slice(8))}
                </Text>
                {renderDay && !disabled ? (
                  <Text numberOfLines={1} className="font-body text-[9px]" style={{ color: selected ? colors.sand : colors.muted }}>
                    {renderDay(iso)}
                  </Text>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
