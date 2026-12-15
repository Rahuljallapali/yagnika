import { FESTIVAL_NAMES, monthGrid, samvatsaraHeading, teluguCalendarDays, todayIST, type CalendarDay } from '@yagnika/shared';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Overline } from '@/components/ui/Text';
import { dayShortL, monthNameL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const cache = new Map<string, CalendarDay[]>();
/** A year takes ~80 ms to compute; keep the last few so switching back is instant. */
export function yearDays(year: number, lat: number, lng: number): CalendarDay[] {
  const key = `${year}|${lat.toFixed(2)}|${lng.toFixed(2)}`;
  let days = cache.get(key);
  if (!days) {
    days = teluguCalendarDays(`${year}-01-01`, `${year}-12-31`, lat, lng);
    if (cache.size >= 6) cache.delete(cache.keys().next().value as string);
    cache.set(key, days);
  }
  return days;
}

/** The whole year at a glance: 12 small months (festivals, Pournami, Amavasya, Ekadashi) and the festival list. */
export function YearView({
  year,
  onYearChange,
  lat,
  lng,
  onPickDay,
}: {
  year: number;
  onYearChange: (y: number) => void;
  lat: number;
  lng: number;
  onPickDay: (iso: string) => void;
}) {
  const { t, fmt, locale } = useI18n();
  const c = t.calendar;
  const today = useMemo(() => todayIST(), []);
  const days = useMemo(() => yearDays(year, lat, lng), [year, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const samvatsaras = useMemo(() => [...new Set(days.map((d) => d.samvatsara))].map((i) => samvatsaraHeading(i, locale)), [days, locale]);
  const festivalDays = useMemo(() => days.filter((d) => d.festivals.length > 0), [days]);

  const arrow = (delta: number) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={delta < 0 ? c.prevYear : c.nextYear}
      hitSlop={10}
      onPress={() => {
        haptic.tap();
        onYearChange(year + delta);
      }}
      className="h-9 w-9 items-center justify-center rounded-full border border-line bg-white">
      {delta < 0 ? <ChevronLeft size={20} color={colors.sandalwood} /> : <ChevronRight size={20} color={colors.sandalwood} />}
    </Pressable>
  );

  return (
    <View>
      <View className="mb-2 flex-row items-center justify-between">
        {arrow(-1)}
        <View className="flex-1 items-center px-2">
          <Text className="font-heading text-lg text-sandalwood">{fmt(c.yearTitle, { year })}</Text>
          <Text className="text-center font-body-semibold text-[12px] text-vermilion">{samvatsaras.join(' → ')}</Text>
        </View>
        {arrow(1)}
      </View>

      <View className="mb-3 flex-row flex-wrap justify-center gap-x-4 gap-y-1">
        <Legend swatch={{ backgroundColor: colors.saffron }} label={c.legendFestival} />
        <Legend swatch={{ backgroundColor: colors.white, borderWidth: 2, borderColor: colors.gold }} label={c.legendPurnima} />
        <Legend swatch={{ backgroundColor: colors.sandalwood }} label={c.legendAmavasya} />
        <Legend swatch={{ backgroundColor: colors.vermilion, width: 6, height: 6 }} label={c.legendEkadashi} />
      </View>

      <View className="flex-row flex-wrap justify-between">
        {Array.from({ length: 12 }, (_, m) => (
          <MiniMonth key={`${year}-${m}`} year={year} month0={m} byIso={byIso} today={today} onPickDay={onPickDay} />
        ))}
      </View>

      <Card tone="sand" className="mt-2">
        <Overline className="mb-2">{fmt(c.festivalsOfYear, { year })}</Overline>
        {festivalDays.map((d) => (
          <Pressable
            key={d.iso}
            accessibilityRole="button"
            onPress={() => {
              haptic.tap();
              onPickDay(d.iso);
            }}
            className="flex-row border-b border-dashed border-line py-1.5 active:opacity-70">
            <Text className="w-[86px] font-body-semibold text-[13px] text-sandalwood">
              {Number(d.iso.slice(8))} {monthNameL(Number(d.iso.slice(5, 7)) - 1, locale).slice(0, 4)}
            </Text>
            <Text className="flex-1 font-body-bold text-[13px]" style={{ color: d.iso < today ? colors.muted : colors.vermilion }}>
              {d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ')}
            </Text>
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: object; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View style={[{ width: 11, height: 11, borderRadius: 6 }, swatch]} />
      <Text className="font-body text-[11px] text-sandalwood-soft">{label}</Text>
    </View>
  );
}

const MiniMonth = memo(function MiniMonth({
  year,
  month0,
  byIso,
  today,
  onPickDay,
}: {
  year: number;
  month0: number;
  byIso: Map<string, CalendarDay>;
  today: string;
  onPickDay: (iso: string) => void;
}) {
  const { locale } = useI18n();
  const weeks = monthGrid(year, month0 + 1);
  return (
    <View className="mb-3 w-[48.5%] rounded-xl border border-line bg-white p-2">
      <Text className="mb-1 text-center font-heading text-[13px] text-sandalwood">{monthNameL(month0, locale)}</Text>
      <View className="flex-row">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <Text key={d} className="flex-1 text-center font-body-semibold text-[8px]" style={{ color: d === 0 ? colors.danger : colors.goldDeep }}>
            {dayShortL(d, locale).slice(0, 2)}
          </Text>
        ))}
      </View>
      {weeks.map((week, w) => (
        <View key={w} className="flex-row">
          {week.map((iso, i) => {
            if (!iso) return <View key={i} className="flex-1" style={{ height: 19 }} />;
            const d = byIso.get(iso);
            const fest = !!d?.festivals.length;
            const purnima = !!d?.markers.includes('PURNIMA');
            const amavasya = !!d?.markers.includes('AMAVASYA');
            const ekadashi = !!d?.markers.includes('EKADASHI');
            const bg = fest ? colors.saffron : amavasya ? colors.sandalwood : colors.white;
            const fg = fest || amavasya ? colors.white : i === 0 ? colors.danger : colors.ink;
            return (
              <Pressable
                key={iso}
                accessibilityRole="button"
                accessibilityLabel={d && fest ? `${iso} ${d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ')}` : iso}
                onPress={() => {
                  haptic.tap();
                  onPickDay(iso);
                }}
                className="flex-1 items-center"
                style={{ height: 19 }}>
                <View
                  style={{
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: bg,
                    borderWidth: iso === today ? 1.5 : purnima && !fest ? 1.5 : 0,
                    borderColor: iso === today ? colors.vermilion : colors.gold,
                  }}>
                  <Text className="font-body-semibold text-[8.5px]" style={{ color: fg }}>
                    {Number(iso.slice(8))}
                  </Text>
                </View>
                {ekadashi ? <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: colors.vermilion }} /> : null}
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
});
