import {
  CALENDAR_INFO,
  calendarDayDetail,
  festivalDay,
  calendarInfoDays,
  calendarTithiName,
  DAY_MARKER_NAMES,
  daySymbols,
  MARKER_SYMBOL,
  FESTIVAL_NAMES,
  monthGrid,
  samvatsaraHeading,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
  type CalendarInfo,
  type CalendarSymbol,
} from '@yagnika/shared';
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Card, Chip } from '@/components/ui/Card';
import { Overline } from '@/components/ui/Text';
import { dayShortL, monthNameL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

import { SymbolIcon, Thoranam } from './CalendarSymbol';

type Period = number | 'year'; // month index 0..11, or the whole year

/** The symbol shown on each "Show" choice (none for "Every day"). */
const INFO_SYMBOL: Partial<Record<CalendarInfo, CalendarSymbol>> = { FESTIVALS: 'DIYA', ...MARKER_SYMBOL };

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

const monthOf = (iso: string) => Number(iso.slice(5, 7)) - 1;
const weekdayOf = (iso: string) => new Date(`${iso}T12:00:00Z`).getUTCDay();

/**
 * The year's Panchangam, one month at a time: a month picker (or "Whole year") and what to see —
 * festivals, Ekadashi, Pournami, Amavasya, Pradosham, Sankashti or every day. Tapping a day opens it.
 */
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
  const thisYear = Number(today.slice(0, 4));
  const [period, setPeriod] = useState<Period>(() => (year === thisYear ? monthOf(today) : 0));
  const [info, setInfo] = useState<CalendarInfo>('FESTIVALS');
  const [pickerOpen, setPickerOpen] = useState(false);

  const days = useMemo(() => yearDays(year, lat, lng), [year, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const samvatsaras = useMemo(() => [...new Set(days.map((d) => d.samvatsara))].map((i) => samvatsaraHeading(i, locale)), [days, locale]);
  const inPeriod = useMemo(() => (period === 'year' ? days : days.filter((d) => monthOf(d.iso) === period)), [days, period]);
  // "Every day" for a whole year would be 365 rows — show festivals until a month is picked.
  const effectiveInfo: CalendarInfo = info === 'ALL' && period === 'year' ? 'FESTIVALS' : info;
  const listed = useMemo(() => calendarInfoDays(inPeriod, effectiveInfo), [inPeriod, effectiveInfo]);
  const matches = useMemo(() => new Set(listed.map((d) => d.iso)), [listed]);

  const infoLabel = (k: CalendarInfo) =>
    k === 'FESTIVALS'
      ? c.infoFestivals
      : k === 'ALL'
        ? c.infoAll
        : k === 'PURNIMA'
          ? c.legendPurnima
          : k === 'AMAVASYA'
            ? c.legendAmavasya
            : k === 'EKADASHI'
              ? c.legendEkadashi
              : DAY_MARKER_NAMES[k][locale];
  const periodLabel = period === 'year' ? `${c.wholeYear} ${year}` : `${monthNameL(period, locale)} ${year}`;
  const fest = (d: CalendarDay) => d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ');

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

  const pick = (p: Period) => {
    haptic.tap();
    setPeriod(p);
    setPickerOpen(false);
  };

  return (
    <View>
      <View className="mb-3 flex-row items-center justify-between">
        {arrow(-1)}
        <View className="flex-1 items-center px-2">
          <Text className="font-heading text-lg text-sandalwood">{fmt(c.yearTitle, { year })}</Text>
          <Text className="text-center font-body-semibold text-[12px] text-vermilion">{samvatsaras.join(' → ')}</Text>
        </View>
        {arrow(1)}
      </View>

      {/* month picker */}
      <Text className="mb-1.5 font-body-semibold text-[13px] text-sandalwood">{c.chooseMonth}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${c.chooseMonth}: ${periodLabel}`}
        accessibilityState={{ expanded: pickerOpen }}
        onPress={() => {
          haptic.tap();
          setPickerOpen((o) => !o);
        }}
        className="mb-3 min-h-[48px] flex-row items-center justify-between rounded-xl border border-gold/70 bg-white px-4 active:opacity-80">
        <View className="flex-row items-center gap-2">
          <CalendarDays size={18} color={colors.saffron} />
          <Text className="font-body-bold text-[15px] text-sandalwood">{periodLabel}</Text>
        </View>
        {pickerOpen ? <ChevronUp size={18} color={colors.sandalwood} /> : <ChevronDown size={18} color={colors.sandalwood} />}
      </Pressable>
      {pickerOpen ? (
        <Card className="mb-3">
          <View className="flex-row flex-wrap justify-between">
            {Array.from({ length: 12 }, (_, m) => {
              const on = period === m;
              const current = year === thisYear && m === monthOf(today);
              return (
                <Pressable
                  key={m}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => pick(m)}
                  className="mb-2 w-[31.5%] items-center rounded-lg py-2.5"
                  style={{ backgroundColor: on ? colors.saffron : colors.sand, borderWidth: current && !on ? 1 : 0, borderColor: colors.vermilion }}>
                  <Text className="font-body-semibold text-[13px]" style={{ color: on ? colors.white : colors.sandalwood }}>
                    {monthNameL(m, locale)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: period === 'year' }}
            onPress={() => pick('year')}
            className="items-center rounded-lg border py-2.5"
            style={{ backgroundColor: period === 'year' ? colors.saffron : colors.white, borderColor: period === 'year' ? colors.saffron : colors.line }}>
            <Text className="font-body-semibold text-[13px]" style={{ color: period === 'year' ? colors.white : colors.sandalwood }}>
              {c.wholeYear}
            </Text>
          </Pressable>
        </Card>
      ) : null}

      {/* what to show */}
      <Text className="mb-1.5 font-body-semibold text-[13px] text-sandalwood">{c.show}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-2" contentContainerStyle={{ paddingRight: 8 }}>
        {CALENDAR_INFO.filter((k) => k !== 'ALL' || period !== 'year').map((k) => (
          <Chip
            key={k}
            label={infoLabel(k)}
            icon={INFO_SYMBOL[k] ? <SymbolIcon symbol={INFO_SYMBOL[k]} size={16} /> : undefined}
            selected={effectiveInfo === k}
            onPress={() => setInfo(k)}
          />
        ))}
      </ScrollView>

      {period !== 'year' ? (
        <MonthGrid
          year={year}
          month0={period}
          byIso={byIso}
          today={today}
          matches={effectiveInfo === 'ALL' ? null : matches}
          onPickDay={onPickDay}
          title={periodLabel}
          legend={(['FESTIVALS', 'PURNIMA', 'AMAVASYA', 'EKADASHI', 'PRADOSHAM', 'SANKASHTI'] as const).map((k) => ({
            symbol: INFO_SYMBOL[k] as CalendarSymbol,
            label: k === 'FESTIVALS' ? c.legendFestival : infoLabel(k),
          }))}
        />
      ) : null}

      <Card tone="sand">
        <Overline className="mb-2">
          {infoLabel(effectiveInfo)} · {periodLabel}
        </Overline>
        {listed.length === 0 ? <Text className="font-body text-sm text-sandalwood-soft">{fmt(c.nothingIn, { period: periodLabel })}</Text> : null}
        {listed.map((d, i) => {
          const newMonth = period === 'year' && (i === 0 || monthOf(listed[i - 1].iso) !== monthOf(d.iso));
          const title =
            effectiveInfo === 'FESTIVALS' || (effectiveInfo === 'ALL' && d.festivals.length)
              ? fest(d)
              : effectiveInfo === 'ALL'
                ? calendarTithiName(d, locale)
                : infoLabel(effectiveInfo);
          const wd = weekdayOf(d.iso);
          return (
            <View key={d.iso}>
              {newMonth ? (
                <Text className="mt-2 mb-0.5 font-body-bold text-[11px] tracking-widest text-gold-deep uppercase">{monthNameL(monthOf(d.iso), locale)}</Text>
              ) : null}
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  haptic.tap();
                  onPickDay(d.iso);
                }}
                className="flex-row border-b border-dashed border-line py-2 active:opacity-70">
                <View className="w-12 items-center">
                  <Text className="font-heading text-xl" style={{ color: d.iso === today ? colors.vermilion : colors.sandalwood }}>
                    {Number(d.iso.slice(8))}
                  </Text>
                  <Text className="font-body-semibold text-[11px]" style={{ color: wd === 0 ? colors.danger : colors.goldDeep }}>
                    {dayShortL(wd, locale)}
                  </Text>
                </View>
                <View className="w-8 items-center pt-1">
                  {(() => {
                    const sym = effectiveInfo === 'FESTIVALS' || effectiveInfo === 'ALL' ? daySymbols(d, 1)[0] : INFO_SYMBOL[effectiveInfo];
                    return sym ? <SymbolIcon symbol={sym} size={24} /> : null;
                  })()}
                </View>
                <View className="flex-1 pl-2">
                  <Text className="font-body-bold text-[14px]" style={{ color: d.iso < today ? colors.muted : colors.vermilion }}>
                    {title}
                  </Text>
                  <Text className="font-body text-[12px] leading-[18px] text-sandalwood-soft">{calendarDayDetail(d.festivals[0] ? festivalDay(d, d.festivals[0]) : d, locale)}</Text>
                  {effectiveInfo !== 'FESTIVALS' && effectiveInfo !== 'ALL' && d.festivals.length ? (
                    <Text className="font-body-semibold text-[12px] text-saffron">{fest(d)}</Text>
                  ) : null}
                </View>
              </Pressable>
            </View>
          );
        })}
      </Card>
    </View>
  );
}

/** One month, drawn like a traditional Telugu calendar: a thoranam on top, and in every day the date,
 *  tithi and its symbol (full moon, namam, diya, kite …). The chosen kind of day is outlined. */
function MonthGrid({
  year,
  month0,
  byIso,
  today,
  matches,
  onPickDay,
  title,
  legend,
}: {
  year: number;
  month0: number;
  byIso: Map<string, CalendarDay>;
  today: string;
  matches: Set<string> | null;
  onPickDay: (iso: string) => void;
  title: string;
  legend: { symbol: CalendarSymbol; label: string }[];
}) {
  const { locale } = useI18n();
  const weeks = monthGrid(year, month0 + 1);
  return (
    <View className="mb-3 overflow-hidden rounded-2xl border border-gold/60 bg-white">
      <Thoranam />
      <Text className="mb-1.5 text-center font-heading text-lg text-vermilion">{title}</Text>
      <View className="mx-2 flex-row overflow-hidden rounded-t-lg bg-sandalwood">
        {[0, 1, 2, 3, 4, 5, 6].map((d) => (
          <Text
            key={d}
            className="flex-1 py-1 text-center font-body-bold text-[11px]"
            style={{ color: d === 0 ? colors.white : colors.sand, backgroundColor: d === 0 ? colors.vermilion : 'transparent' }}>
            {dayShortL(d, locale)}
          </Text>
        ))}
      </View>
      <View className="mx-2 border-l border-gold/50">
        {weeks.map((week, w) => (
          <View key={w} className="flex-row">
            {week.map((iso, i) => {
              if (!iso) return <View key={i} className="flex-1 border-r border-b border-gold/50 bg-parchment" style={{ height: 58 }} />;
              const d = byIso.get(iso);
              const fest = !!d?.festivals.length;
              const purnima = !!d?.markers.includes('PURNIMA');
              const amavasya = !!d?.markers.includes('AMAVASYA');
              const symbols = d ? daySymbols(d, 1) : [];
              const hit = !!matches?.has(iso);
              const bg = amavasya ? '#E7E5E4' : purnima ? '#FEF3C7' : fest ? '#FFF7ED' : colors.white;
              const tithi = d ? calendarTithiName(d, locale) : '';
              const festName = d && fest ? d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ') : '';
              return (
                <Pressable
                  key={iso}
                  accessibilityRole="button"
                  accessibilityLabel={[iso, tithi, festName].filter(Boolean).join(', ')}
                  onPress={() => {
                    haptic.tap();
                    onPickDay(iso);
                  }}
                  className="flex-1 justify-between border-r border-b border-gold/50 px-[3px] pt-[3px] pb-[2px] active:opacity-70"
                  style={{ height: 58, backgroundColor: bg, borderWidth: hit ? 2 : undefined, borderColor: hit ? colors.saffron : undefined }}>
                  <View className="flex-row items-start justify-between">
                    <View style={iso === today ? { backgroundColor: colors.vermilion, borderRadius: 5, paddingHorizontal: 3 } : undefined}>
                      <Text className="font-heading text-[15px]" style={{ color: iso === today ? colors.white : i === 0 || fest ? colors.vermilion : colors.sandalwood }}>
                        {Number(iso.slice(8))}
                      </Text>
                    </View>
                    {symbols[0] ? <SymbolIcon symbol={symbols[0]} size={17} /> : null}
                  </View>
                  <Text numberOfLines={1} className="font-body text-[8.5px]" style={{ color: fest ? colors.vermilion : colors.sandalwoodSoft }}>
                    {fest ? festName : tithi}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
      <View className="flex-row flex-wrap justify-center gap-x-3 gap-y-1.5 px-2 py-3">
        {legend.map((l) => (
          <View key={l.symbol} className="flex-row items-center gap-1">
            <SymbolIcon symbol={l.symbol} size={16} />
            <Text className="font-body text-[11px] text-sandalwood-soft">{l.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
