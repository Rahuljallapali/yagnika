import {
  addDaysISO,
  BIRTH_PLACES,
  calendarTithiName,
  findMuhurats,
  formatTimeIST,
  isMuhuratOccasion,
  LUNAR_MONTH_NAMES,
  MUHURAT_OCCASION_NAMES,
  MUHURAT_OCCASIONS,
  MUHURAT_RULES,
  PANCHANG_NAMES,
  todayIST,
  validBookingDate,
  type MuhuratDay,
  type MuhuratOccasion,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarCheck, Check, ChevronDown, Info, Moon, Search, Sun } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card, Chip } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Caption, Label, Overline } from '@/components/ui/Text';
import { formatDayLongL, monthNameL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const CHUNK_DAYS = 91;
const MAX_DAYS = 400;
const istDate = (d: Date) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);

interface FinderState {
  occasion: MuhuratOccasion;
  cityId: string;
  janma: number | null;
  from: string;
  until: string;
  days: MuhuratDay[];
}

/** Occasion → good days and time windows (see findMuhurats). */
export default function MuhuratScreen() {
  const { t, fmt, plural, locale } = useI18n();
  const F = t.muhuratFinder;
  const params = useLocalSearchParams<{ occasion?: string }>();
  const today = useMemo(() => todayIST(), []);
  const initial = params.occasion?.toUpperCase();
  const [occasion, setOccasion] = useState<MuhuratOccasion>(isMuhuratOccasion(initial) ? initial : 'VIVAHA');
  const [cityId, setCityId] = useState(BIRTH_PLACES[0].id);
  const [janma, setJanma] = useState<number | null>(null);
  const [from, setFrom] = useState(today);
  const [search, setSearch] = useState<FinderState | null>(null);

  const starts = useMemo(() => {
    const out = [{ value: today, label: F.thisMonth }];
    let [y, m] = today.split('-').map(Number);
    for (let i = 0; i < 11; i++) {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      out.push({ value: `${y}-${String(m).padStart(2, '0')}-01`, label: `${monthNameL(m - 1, locale)} ${y}` });
    }
    return out;
  }, [today, locale, F.thisMonth]);

  function run(base: Omit<FinderState, 'until' | 'days'>, start: string, prior: MuhuratDay[]) {
    const city = BIRTH_PLACES.find((c) => c.id === base.cityId) ?? BIRTH_PLACES[0];
    const days = findMuhurats(base.occasion, start, CHUNK_DAYS, city.lat, city.lng, base.janma);
    haptic.success();
    setSearch({ ...base, until: addDaysISO(start, CHUNK_DAYS), days: [...prior, ...days] });
  }

  const city = BIRTH_PLACES.find((c) => c.id === (search?.cityId ?? cityId)) ?? BIRTH_PLACES[0];
  const byMonth = new Map<string, MuhuratDay[]>();
  for (const d of search?.days ?? []) byMonth.set(d.iso.slice(0, 7), [...(byMonth.get(d.iso.slice(0, 7)) ?? []), d]);
  const canMore = search ? addDaysISO(search.from, MAX_DAYS) > search.until : false;
  const pooja = search ? MUHURAT_RULES[search.occasion].pooja : null;

  return (
    <Screen header={<AppHeader title={F.eyebrow} subtitle={F.title} fallback="/bhakti" />}>
      <Caption className="mb-3">{F.subtitle}</Caption>
      <Card>
        <Label className="mb-2 text-[13px]">{F.occasion}</Label>
        <View className="mb-4 flex-row flex-wrap gap-2">
          {MUHURAT_OCCASIONS.map((o) => (
            <Chip key={o} label={MUHURAT_OCCASION_NAMES[o][locale]} selected={occasion === o} onPress={() => setOccasion(o)} />
          ))}
        </View>
        <Dropdown label={F.city} value={cityId} onChange={setCityId} options={BIRTH_PLACES.map((c) => ({ value: c.id, label: c.names[locale] }))} />
        <Dropdown label={F.from} value={from} onChange={setFrom} options={starts} />
        <Dropdown
          label={F.janma}
          value={janma === null ? '' : String(janma)}
          onChange={(v) => setJanma(v === '' ? null : Number(v))}
          options={[{ value: '', label: F.notKnown }, ...PANCHANG_NAMES[locale].nakshatra.map((n, i) => ({ value: String(i), label: n }))]}
          hint={F.janmaHint}
        />
        <Button title={F.find} icon={Search} onPress={() => run({ occasion, cityId, janma, from }, from, [])} />
      </Card>

      {search ? (
        <View className="mt-5">
          <Text className="font-heading text-lg text-vermilion" accessibilityRole="header">
            {MUHURAT_OCCASION_NAMES[search.occasion][locale]} · {plural(search.days.length, F.goodDays)}
          </Text>
          <Caption className="mb-3">
            {fmt(F.range, { from: formatDayLongL(search.from, locale), to: formatDayLongL(addDaysISO(search.until, -1), locale) })} · {fmt(F.timesFor, { city: city.names[locale] })}
          </Caption>
          {search.days.length === 0 ? (
            <Card>
              <Caption>{F.none}</Caption>
            </Card>
          ) : null}
          {[...byMonth].map(([ym, days]) => (
            <View key={ym} className="mb-2">
              <Overline className="mb-2 mt-2">
                {monthNameL(Number(ym.slice(5, 7)) - 1, locale)} {ym.slice(0, 4)}
              </Overline>
              {days.map((d) => {
                const first = d.windows[0];
                const bookable = pooja && validBookingDate(d.iso, today);
                return (
                  <Card key={d.iso} className="mb-2.5">
                    <Text className="font-body-bold text-[15px] text-sandalwood">{formatDayLongL(d.iso, locale)}</Text>
                    <Caption>
                      {LUNAR_MONTH_NAMES[locale][d.month]} · {calendarTithiName({ tithi: first.tithi }, locale)} · {PANCHANG_NAMES[locale].nakshatra[first.nakshatra]}
                    </Caption>
                    <View className="mt-2 flex-row flex-wrap gap-2">
                      {d.windows.map((w) => (
                        <View
                          key={w.start.toISOString()}
                          className="flex-row items-center gap-1.5 rounded-full border px-3 py-1"
                          style={{ borderColor: w.abhijit ? colors.gold : colors.line, backgroundColor: w.abhijit ? '#FFFBEB' : colors.white }}
                          accessible
                          accessibilityLabel={`${w.night ? `${F.night}: ` : ''}${formatTimeIST(w.start)} – ${formatTimeIST(w.end)}${w.abhijit ? `, ${F.abhijit}` : ''}`}
                        >
                          {w.night ? <Moon size={13} color={colors.goldDeep} /> : <Sun size={13} color={colors.saffron} />}
                          <Text className="font-body-semibold text-[13px] text-sandalwood">
                            {formatTimeIST(w.start)} – {formatTimeIST(w.end)}
                            {istDate(w.end) !== d.iso ? ` (${F.nextMorning})` : ''}
                          </Text>
                          {w.abhijit ? <Text className="font-body-semibold text-[11px] text-gold-deep">· {F.abhijit}</Text> : null}
                        </View>
                      ))}
                    </View>
                    {bookable ? (
                      <View className="mt-3">
                        <Button
                          title={F.book}
                          icon={CalendarCheck}
                          variant="ghost"
                          size="sm"
                          onPress={() => router.push({ pathname: '/pooja/[slug]', params: { slug: pooja, date: d.iso } })}
                        />
                      </View>
                    ) : null}
                  </Card>
                );
              })}
            </View>
          ))}
          {canMore ? <Button title={F.showMore} icon={ChevronDown} variant="outline" onPress={() => run(search, search.until, search.days)} /> : null}
        </View>
      ) : null}

      <View className="mt-4 flex-row items-start gap-1.5">
        <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
        <Caption className="flex-1">{F.rulesNote}</Caption>
      </View>
    </Screen>
  );
}

function Dropdown({ label, value, onChange, options, hint }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value)?.label ?? '';
  return (
    <View className="mb-4">
      <Label className="mb-1.5 text-[13px]">{label}</Label>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current}`}
        accessibilityState={{ expanded: open }}
        onPress={() => {
          haptic.tap();
          setOpen((o) => !o);
        }}
        className="flex-row items-center rounded-xl border border-line bg-white px-3.5 py-3">
        <Text className="flex-1 font-body-semibold text-[15px] text-sandalwood">{current}</Text>
        <ChevronDown size={18} color={colors.sandalwood} style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }} />
      </Pressable>
      {open ? (
        <ScrollView nestedScrollEnabled className="mt-1 max-h-72 rounded-xl border border-line bg-white">
          {options.map((o) => (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: o.value === value }}
              onPress={() => {
                haptic.tap();
                onChange(o.value);
                setOpen(false);
              }}
              className="flex-row items-center border-b border-line/60 px-3.5 py-2.5 active:bg-sand">
              <Text className="flex-1 font-body text-[14px] text-sandalwood">{o.label}</Text>
              {o.value === value ? <Check size={16} color={colors.saffron} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      ) : null}
      {hint ? <Caption className="mt-1">{hint}</Caption> : null}
    </View>
  );
}
