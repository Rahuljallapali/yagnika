import { BIRTH_PLACES, computeJathakam, formatTimeIST, localizeJathakam, todayIST, type Jathakam } from '@yagnika/shared';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { Check, ChevronDown, Info, MapPin, Search, Sparkles } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card, Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Label, Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const OTHER = '__other__';
const pad = (n: number) => String(n).padStart(2, '0');
const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

interface Result {
  name: string;
  date: string;
  place: string;
  j: Jathakam;
}

/** Basic Jathakam from birth date, time (IST) and place. */
export function JathakamSection() {
  const { t, fmt, locale } = useI18n();
  const j = t.jathakam;
  const b = t.bhaktiApp;
  const today = useMemo(() => todayIST(), []);
  const [name, setName] = useState('');
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [hour, setHour] = useState('');
  const [minute, setMinute] = useState('');
  const [pm, setPm] = useState<'AM' | 'PM'>('AM');
  const [cityId, setCityId] = useState(BIRTH_PLACES[0].id);
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [other, setOther] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const city = BIRTH_PLACES.find((p) => p.id === cityId) ?? null;
  const cityLabel = cityId === OTHER ? (other?.label ?? j.otherPlace) : (city?.names[locale] ?? '');

  async function search() {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setNotFound(false);
    try {
      const found = await Location.geocodeAsync(`${q}, India`);
      const hit = found.find((f) => f.latitude > 6 && f.latitude < 38 && f.longitude > 68 && f.longitude < 98);
      if (hit) setOther({ lat: hit.latitude, lng: hit.longitude, label: q });
      else {
        setOther(null);
        setNotFound(true);
      }
    } catch {
      setOther(null);
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  }

  function calculate() {
    setError(null);
    const d = Number(day);
    const m = Number(month);
    const y = Number(year);
    const h = Number(hour);
    const mi = Number(minute);
    const iso = `${y}-${pad(m)}-${pad(d)}`;
    const valid =
      y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && h >= 1 && h <= 12 && minute !== '' && mi >= 0 && mi <= 59 && new Date(`${iso}T00:00:00Z`).getUTCDate() === d;
    const point = cityId === OTHER ? other : city && { lat: city.lat, lng: city.lng, label: city.names[locale] };
    if (!valid || !point) return setError(j.invalid);
    if (iso > today) return setError(j.future);
    const h24 = (h % 12) + (pm === 'PM' ? 12 : 0);
    haptic.success();
    setResult({ name: name.trim(), date: iso, place: point.label, j: computeJathakam(iso, `${pad(h24)}:${pad(mi)}`, point.lat, point.lng) });
  }

  const l = result ? localizeJathakam(result.j, locale) : null;
  const nearEdge = result ? result.j.lagnaDegree < 1 || result.j.lagnaDegree > 29 : false;

  return (
    <View>
      <Card>
        <Field label={j.name} value={name} onChangeText={setName} autoComplete="name" maxLength={80} containerClassName="mb-3" />

        <Label className="mb-1.5 text-[13px]">{j.birthDate}</Label>
        <View className="mb-3 flex-row gap-2">
          <Field placeholder={b.day} accessibilityLabel={`${j.birthDate} ${b.day}`} value={day} onChangeText={(v) => setDay(digits(v, 2))} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
          <Field placeholder={b.month} accessibilityLabel={`${j.birthDate} ${b.month}`} value={month} onChangeText={(v) => setMonth(digits(v, 2))} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
          <Field placeholder={b.year} accessibilityLabel={`${j.birthDate} ${b.year}`} value={year} onChangeText={(v) => setYear(digits(v, 4))} keyboardType="number-pad" maxLength={4} containerClassName="flex-[1.4]" />
        </View>

        <Label className="mb-1.5 text-[13px]">{j.birthTime}</Label>
        <View className="flex-row items-center gap-2">
          <Field placeholder={b.hour} accessibilityLabel={`${j.birthTime} ${b.hour}`} value={hour} onChangeText={(v) => setHour(digits(v, 2))} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
          <Text className="font-heading text-xl text-sandalwood">:</Text>
          <Field placeholder={b.minute} accessibilityLabel={`${j.birthTime} ${b.minute}`} value={minute} onChangeText={(v) => setMinute(digits(v, 2))} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
          <View className="w-32">
            <Segmented
              options={[
                { value: 'AM', label: b.am },
                { value: 'PM', label: b.pm },
              ]}
              value={pm}
              onChange={setPm}
            />
          </View>
        </View>
        <Caption className="mt-1 mb-3">{j.birthTimeHint}</Caption>

        <Label className="mb-1.5 text-[13px]">{j.birthPlace}</Label>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${b.chooseCity}: ${cityLabel}`}
          accessibilityState={{ expanded: listOpen }}
          onPress={() => {
            haptic.tap();
            setListOpen((o) => !o);
          }}
          className="flex-row items-center rounded-xl border border-line bg-white px-3.5 py-3">
          <MapPin size={16} color={colors.goldDeep} />
          <Text className="ml-2 flex-1 font-body-semibold text-[15px] text-sandalwood">{cityLabel}</Text>
          <ChevronDown size={18} color={colors.sandalwood} style={{ transform: [{ rotate: listOpen ? '180deg' : '0deg' }] }} />
        </Pressable>
        {listOpen ? (
          <View className="mt-1 max-h-72 overflow-hidden rounded-xl border border-line bg-white">
            {[...BIRTH_PLACES.map((p) => ({ id: p.id, label: p.names[locale] })), { id: OTHER, label: j.otherPlace }].map((p) => (
              <Pressable
                key={p.id}
                accessibilityRole="button"
                accessibilityState={{ selected: cityId === p.id }}
                onPress={() => {
                  haptic.tap();
                  setCityId(p.id);
                  setListOpen(false);
                }}
                className="flex-row items-center border-b border-line/60 px-3.5 py-2.5 active:bg-sand">
                <Text className="flex-1 font-body text-[14px] text-sandalwood">{p.label}</Text>
                {cityId === p.id ? <Check size={16} color={colors.saffron} /> : null}
              </Pressable>
            ))}
          </View>
        ) : null}
        {cityId === OTHER ? (
          <View className="mt-3 rounded-xl bg-sand p-3">
            <Field label={j.searchPlace} placeholder={j.searchPlaceholder} value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => void search()} />
            <Button title={j.search} icon={Search} variant="outline" size="sm" onPress={() => void search()} loading={searching} />
            {other ? (
              <View className="mt-2 flex-row items-center gap-1.5">
                <Check size={14} color={colors.success} />
                <Text className="font-body-semibold text-[13px] text-success">
                  {other.label} ({other.lat.toFixed(2)}°, {other.lng.toFixed(2)}°)
                </Text>
              </View>
            ) : notFound ? (
              <Caption className="mt-2">{j.noPlaces}</Caption>
            ) : null}
          </View>
        ) : null}

        {error ? (
          <View className="mt-3">
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          </View>
        ) : null}
        <View className="mt-4">
          <Button title={j.calculate} icon={Sparkles} onPress={calculate} />
        </View>
      </Card>

      {result && l ? (
        <View className="mt-5">
          <TempleArchCard>
            <Text className="text-center font-heading text-lg text-vermilion" accessibilityRole="header">
              {result.name ? fmt(j.resultFor, { name: result.name }) : j.result}
            </Text>
            <Caption className="mb-3 text-center">
              {fmt(j.born, { date: formatDateL(new Date(`${result.date}T12:00:00+05:30`), locale), time: formatTimeIST(result.j.birth), place: result.place })}
            </Caption>
            <View className="flex-row flex-wrap">
              <Fact label={j.nakshatra} value={l.nakshatra} sub={fmt(j.pada, { n: result.j.pada })} wide />
              <Fact label={j.rashi} value={l.rashi} />
              <Fact label={j.lagna} value={l.lagna} />
              <Fact label={j.sunRashi} value={l.sunRashi} />
              <Fact label={j.tithi} value={l.tithi} />
              <Fact label={j.vara} value={l.vara} />
              <Fact label={j.yoga} value={l.yoga} />
              <Fact label={j.karana} value={l.karana} />
            </View>
            <View className="mt-1 items-center rounded-xl bg-parchment p-3">
              <Overline className="mb-2 text-center">{j.namaAksharalu}</Overline>
              <View className="flex-row flex-wrap justify-center gap-2">
                {l.namaAksharalu.map((a, i) => {
                  const active = i === result.j.pada - 1;
                  return (
                    <View key={i} className="rounded-full border px-3 py-1" style={{ borderColor: active ? colors.saffron : colors.line, backgroundColor: active ? colors.saffron : colors.white }}>
                      <Text className="font-body-bold text-[16px]" style={{ color: active ? colors.white : colors.sandalwood }}>
                        {a}
                      </Text>
                    </View>
                  );
                })}
              </View>
              <Caption className="mt-2 text-center">
                {fmt(j.padaAkshara, { n: result.j.pada })}: {l.padaAkshara}
              </Caption>
            </View>
            {nearEdge ? (
              <View className="mt-3">
                <Banner tone="warn">
                  <BannerText tone="warn">{j.lagnaNearEdge}</BannerText>
                </Banner>
              </View>
            ) : null}
            <View className="mt-3 flex-row items-start gap-1.5">
              <Info size={13} color={colors.muted} style={{ marginTop: 2 }} />
              <Caption className="flex-1">{j.disclaimer}</Caption>
            </View>
            <View className="mt-3">
              <Button title={j.bookPooja} variant="outline" size="sm" onPress={() => router.push('/poojas')} />
            </View>
          </TempleArchCard>
        </View>
      ) : null}
    </View>
  );
}

function Fact({ label, value, sub, wide }: { label: string; value: string; sub?: string; wide?: boolean }) {
  return (
    <View className={wide ? 'mb-3 w-full' : 'mb-3 w-1/2 pr-2'}>
      <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-gold-deep">{label}</Text>
      <Text className="font-display text-[17px] leading-6 text-sandalwood">
        {value}
        {sub ? <Text className="font-body-semibold text-[13px] text-saffron-dark">{`  · ${sub}`}</Text> : null}
      </Text>
    </View>
  );
}
