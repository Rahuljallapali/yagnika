import {
  ADHIKA_LABEL,
  addDaysISO,
  DAY_MARKER_NAMES,
  FESTIVAL_NAMES,
  formatTimeIST,
  getPanchang,
  localizePanchang,
  LUNAR_MONTH_NAMES,
  MASAM_LABEL,
  panchangShareCard,
  monthHeadings,
  PANCHANG_LABELS,
  PANCHANG_NAMES,
  shiftMonth,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
  type FestivalId,
} from '@yagnika/shared';
import { Info, Sunrise, Sunset } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { YearView } from './YearView';
import { ShareButton } from '@/components/share/ShareButton';
import { Card, Segmented } from '@/components/ui/Card';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { Caption, Overline } from '@/components/ui/Text';
import { useDeviceLocation } from '@/hooks/useDeviceLocation';
import { formatDateL, formatDayLongL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const pad = (n: number) => String(n).padStart(2, '0');
const HYDERABAD = { lat: 17.385, lng: 78.4867 };
const noon = (iso: string) => new Date(`${iso}T12:00:00+05:30`);

/** Telugu month calendar with tithi per day, festivals, and the Panchangam of the chosen day. */
export function CalendarSection({ initialMode = 'month' }: { initialMode?: 'month' | 'year' }) {
  const { t, fmt, locale } = useI18n();
  const location = useDeviceLocation(false);
  const { lat, lng } = location.coords ?? HYDERABAD;
  const placeLabel = location.coords ? (location.place ?? t.panchang.yourLocation) : 'Hyderabad';
  const today = useMemo(() => todayIST(), []);
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState(() => shiftMonth(today, 0));
  const [mode, setMode] = useState<'month' | 'year'>(initialMode);
  const [year, setYear] = useState(() => Number(today.slice(0, 4)));
  // remounts the month calendar so it opens on a day picked in the year view
  const [calKey, setCalKey] = useState(0);
  const openDay = (iso: string) => {
    setSelected(iso);
    setView(shiftMonth(iso, 0));
    setCalKey((k) => k + 1);
    setMode('month');
  };

  const days = useMemo(() => {
    const first = `${view.year}-${pad(view.month)}-01`;
    const nextFirst = view.month === 12 ? `${view.year + 1}-01-01` : `${view.year}-${pad(view.month + 1)}-01`;
    return teluguCalendarDays(first, addDaysISO(nextFirst, -1), lat, lng);
  }, [view, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const heads = useMemo(() => monthHeadings(days, locale), [days, locale]);
  const names = PANCHANG_NAMES[locale];
  const PL = PANCHANG_LABELS[locale];
  const tithiName = (d: CalendarDay) => (d.tithi === 30 ? names.amavasya : names.tithi[(d.tithi - 1) % 15]);
  const fest = (id: FestivalId) => FESTIVAL_NAMES[id][locale];
  const sel = byIso.get(selected) ?? null;
  const events = days.filter((d) => d.festivals.length > 0 || d.markers.length > 0);
  const p = useMemo(() => getPanchang(selected, lat, lng), [selected, lat, lng]);
  const n = useMemo(() => localizePanchang(p, locale), [p, locale]);

  const modeSwitch = (
    <View className="mb-4">
      <Segmented
        options={[
          { value: 'month', label: t.bhaktiApp.month },
          { value: 'year', label: t.calendar.fullYear },
        ]}
        value={mode}
        onChange={setMode}
      />
    </View>
  );

  if (mode === 'year') {
    return (
      <View>
        {modeSwitch}
        <YearView year={year} onYearChange={setYear} lat={lat} lng={lng} onPickDay={openDay} />
      </View>
    );
  }

  return (
    <View>
      {modeSwitch}
      <View className="mb-3 items-center">
        <Text className="text-center font-heading text-lg text-vermilion">{heads.samvatsara.join(' / ')}</Text>
        <Text className="text-center font-body text-sm text-sandalwood-soft">
          {heads.masams.join(' – ')} {MASAM_LABEL[locale]}
        </Text>
      </View>

      <MonthCalendar
        key={calKey}
        value={selected}
        onChange={setSelected}
        onViewChange={setView}
        locale={locale}
        labels={{ prev: t.booking.prevMonth, next: t.booking.nextMonth }}
        renderDay={(iso) => {
          const d = byIso.get(iso);
          if (!d) return null;
          return d.festivals.length ? fest(d.festivals[0]) : tithiName(d);
        }}
        dayTone={(iso) => (byIso.get(iso)?.festivals.length ? 'festival' : null)}
      />

      {sel ? (
        <Card className="mt-4">
          <View className="flex-row items-start justify-between gap-2">
            <Overline className="flex-1">{selected === today ? t.panchang.aajKa : t.calendar.dayPanchang}</Overline>
            <ShareButton
              card={() =>
                panchangShareCard({
                  iso: selected,
                  lat,
                  lng,
                  locale,
                  eyebrow: selected === today ? t.panchang.aajKa : t.calendar.dayPanchang,
                  dateLabel: formatDayLongL(selected, locale),
                  place: placeLabel,
                })
              }
            />
          </View>
          <Text className="mt-1 font-heading text-[17px] text-sandalwood">{formatDateL(noon(sel.iso), locale)}</Text>
          <Text className="font-body text-[13px] text-sandalwood-soft">
            {sel.adhika ? `${ADHIKA_LABEL[locale]} ` : ''}
            {LUNAR_MONTH_NAMES[locale][sel.month]} {MASAM_LABEL[locale]} · {n.vara}
          </Text>
          {sel.festivals.length || sel.markers.length ? (
            <View className="mt-2 flex-row flex-wrap gap-1.5">
              {sel.festivals.map((f) => (
                <View key={f} className="rounded-full bg-saffron px-2.5 py-0.5">
                  <Text className="font-body-bold text-[11px] text-white">{fest(f)}</Text>
                </View>
              ))}
              {sel.markers.map((m) => (
                <View key={m} className="rounded-full border border-gold/60 bg-sand px-2.5 py-0.5">
                  <Text className="font-body-bold text-[11px] text-gold-deep">{DAY_MARKER_NAMES[m][locale]}</Text>
                </View>
              ))}
            </View>
          ) : null}

          <View className="mt-3 flex-row items-center justify-between rounded-xl bg-parchment px-3 py-2">
            <View className="flex-row items-center gap-1.5">
              <Sunrise size={16} color={colors.gold} />
              <Text className="font-body-semibold text-[13px] text-sandalwood">{formatTimeIST(p.sunrise)}</Text>
            </View>
            <View className="flex-row items-center gap-1.5">
              <Sunset size={16} color={colors.saffronDark} />
              <Text className="font-body-semibold text-[13px] text-sandalwood">{formatTimeIST(p.sunset)}</Text>
            </View>
          </View>
          <View className="mt-3 flex-row flex-wrap">
            <Fact label={PL.tithi} value={`${n.paksha} · ${n.tithi}`} />
            <Fact label={PL.nakshatra} value={n.nakshatra} />
            <Fact label={PL.yoga} value={n.yoga} />
            <Fact label={PL.karana} value={n.karana} />
          </View>
          <Kaal label={PL.abhijit} range={`${formatTimeIST(p.abhijitMuhurat.start)} – ${formatTimeIST(p.abhijitMuhurat.end)}`} good />
          <Kaal label={PL.rahuKaal} range={`${formatTimeIST(p.rahuKaal.start)} – ${formatTimeIST(p.rahuKaal.end)}`} />
          <Kaal label={PL.yamaganda} range={`${formatTimeIST(p.yamaganda.start)} – ${formatTimeIST(p.yamaganda.end)}`} />
        </Card>
      ) : null}

      <Card className="mt-4" tone="sand">
        <Overline className="mb-2">{t.calendar.festivalsThisMonth}</Overline>
        {events.length === 0 ? (
          <Caption className="text-[13px]">{t.calendar.noFestivals}</Caption>
        ) : (
          events.map((d) => (
            <Pressable
              key={d.iso}
              accessibilityRole="button"
              onPress={() => {
                haptic.tap();
                setSelected(d.iso);
              }}
              className="flex-row items-start justify-between border-b border-dashed border-line py-2 active:opacity-70">
              <Text className="mr-3 font-body-semibold text-[13px] text-sandalwood">{formatDateL(noon(d.iso), locale)}</Text>
              <View className="flex-1 items-end">
                {d.festivals.map((f) => (
                  <Text key={f} className="text-right font-body-bold text-[13px] text-vermilion">
                    {fest(f)}
                  </Text>
                ))}
                {d.markers.length ? (
                  <Text className="text-right font-body text-[11px] text-gold-deep">{d.markers.map((m) => DAY_MARKER_NAMES[m][locale]).join(' · ')}</Text>
                ) : null}
              </View>
            </Pressable>
          ))
        )}
      </Card>

      <View className="mt-3 flex-row items-start gap-1.5">
        <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
        <Caption className="flex-1">{fmt(t.calendar.disclaimer, { place: placeLabel })}</Caption>
      </View>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View className="mb-3 w-1/2 pr-2">
      <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-gold-deep">{label}</Text>
      <Text className="font-display text-[15px] leading-6 text-sandalwood" numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function Kaal({ label, range, good }: { label: string; range: string; good?: boolean }) {
  return (
    <View
      className="mb-2 flex-row items-center justify-between rounded-xl border px-3 py-2"
      style={{ borderColor: good ? 'rgba(21,128,61,0.35)' : 'rgba(185,28,28,0.3)', backgroundColor: good ? 'rgba(21,128,61,0.07)' : 'rgba(185,28,28,0.06)' }}>
      <Text className="font-body-semibold text-[13px] text-sandalwood">{label}</Text>
      <Text className="font-body-bold text-[13px]" style={{ color: good ? colors.success : colors.danger }}>
        {range}
      </Text>
    </View>
  );
}
