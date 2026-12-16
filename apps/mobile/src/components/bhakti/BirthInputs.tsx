import { BIRTH_PLACES, type Locale } from '@yagnika/shared';
import * as Location from 'expo-location';
import { Check, ChevronDown, MapPin, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Caption, Label } from '@/components/ui/Text';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const OTHER = '__other__';
const pad = (n: number) => String(n).padStart(2, '0');
const digits = (v: string, max: number) => v.replace(/\D/g, '').slice(0, max);

export interface BirthDraft {
  name: string;
  day: string;
  month: string;
  year: string;
  hour: string;
  minute: string;
  pm: 'AM' | 'PM';
  cityId: string;
  other: { lat: number; lng: number; label: string } | null;
}

export const emptyBirthDraft = (): BirthDraft => ({ name: '', day: '', month: '', year: '', hour: '', minute: '', pm: 'AM', cityId: BIRTH_PLACES[0].id, other: null });

export interface ParsedBirth {
  name: string;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM, 24-hour IST */
  time: string;
  lat: number;
  lng: number;
  place: string;
}

/** Checks a filled-in draft: the birth details, or why they cannot be used. */
export function parseBirth(v: BirthDraft, locale: Locale, today: string): ParsedBirth | 'invalid' | 'future' {
  const d = Number(v.day);
  const m = Number(v.month);
  const y = Number(v.year);
  const h = Number(v.hour);
  const mi = Number(v.minute);
  const iso = `${y}-${pad(m)}-${pad(d)}`;
  const valid = y >= 1900 && m >= 1 && m <= 12 && d >= 1 && d <= 31 && h >= 1 && h <= 12 && v.minute !== '' && mi >= 0 && mi <= 59 && new Date(`${iso}T00:00:00Z`).getUTCDate() === d;
  const city = BIRTH_PLACES.find((p) => p.id === v.cityId);
  const point = v.cityId === OTHER ? v.other : city && { lat: city.lat, lng: city.lng, label: city.names[locale] };
  if (!valid || !point) return 'invalid';
  if (iso > today) return 'future';
  const h24 = (h % 12) + (v.pm === 'PM' ? 12 : 0);
  return { name: v.name.trim(), date: iso, time: `${pad(h24)}:${pad(mi)}`, lat: point.lat, lng: point.lng, place: point.label };
}

/** Name, date, time (IST) and place of birth — a common city or a searched place. */
export function BirthInputs({ value, onChange }: { value: BirthDraft; onChange: (v: BirthDraft) => void }) {
  const { t, locale } = useI18n();
  const j = t.jathakam;
  const b = t.bhaktiApp;
  const [listOpen, setListOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const set = (patch: Partial<BirthDraft>) => onChange({ ...value, ...patch });

  const city = BIRTH_PLACES.find((p) => p.id === value.cityId) ?? null;
  const cityLabel = value.cityId === OTHER ? (value.other?.label ?? j.otherPlace) : (city?.names[locale] ?? '');

  async function search() {
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setNotFound(false);
    try {
      const found = await Location.geocodeAsync(`${q}, India`);
      const hit = found.find((f) => f.latitude > 6 && f.latitude < 38 && f.longitude > 68 && f.longitude < 98);
      if (hit) set({ other: { lat: hit.latitude, lng: hit.longitude, label: q } });
      else {
        set({ other: null });
        setNotFound(true);
      }
    } catch {
      set({ other: null });
      setNotFound(true);
    } finally {
      setSearching(false);
    }
  }

  return (
    <View>
      <Field label={j.name} value={value.name} onChangeText={(v) => set({ name: v })} maxLength={80} containerClassName="mb-3" />

      <Label className="mb-1.5 text-[13px]">{j.birthDate}</Label>
      <View className="mb-3 flex-row gap-2">
        <Field placeholder={b.day} accessibilityLabel={`${j.birthDate} ${b.day}`} value={value.day} onChangeText={(v) => set({ day: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
        <Field placeholder={b.month} accessibilityLabel={`${j.birthDate} ${b.month}`} value={value.month} onChangeText={(v) => set({ month: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
        <Field placeholder={b.year} accessibilityLabel={`${j.birthDate} ${b.year}`} value={value.year} onChangeText={(v) => set({ year: digits(v, 4) })} keyboardType="number-pad" maxLength={4} containerClassName="flex-[1.4]" />
      </View>

      <Label className="mb-1.5 text-[13px]">{j.birthTime}</Label>
      <View className="flex-row items-center gap-2">
        <Field placeholder={b.hour} accessibilityLabel={`${j.birthTime} ${b.hour}`} value={value.hour} onChangeText={(v) => set({ hour: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
        <Text className="font-heading text-xl text-sandalwood">:</Text>
        <Field placeholder={b.minute} accessibilityLabel={`${j.birthTime} ${b.minute}`} value={value.minute} onChangeText={(v) => set({ minute: digits(v, 2) })} keyboardType="number-pad" maxLength={2} containerClassName="flex-1" />
        <View className="w-32">
          <Segmented
            options={[
              { value: 'AM', label: b.am },
              { value: 'PM', label: b.pm },
            ]}
            value={value.pm}
            onChange={(pm) => set({ pm })}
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
              accessibilityState={{ selected: value.cityId === p.id }}
              onPress={() => {
                haptic.tap();
                set({ cityId: p.id });
                setListOpen(false);
              }}
              className="flex-row items-center border-b border-line/60 px-3.5 py-2.5 active:bg-sand">
              <Text className="flex-1 font-body text-[14px] text-sandalwood">{p.label}</Text>
              {value.cityId === p.id ? <Check size={16} color={colors.saffron} /> : null}
            </Pressable>
          ))}
        </View>
      ) : null}
      {value.cityId === OTHER ? (
        <View className="mt-3 rounded-xl bg-sand p-3">
          <Field label={j.searchPlace} placeholder={j.searchPlaceholder} value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={() => void search()} />
          <Button title={j.search} icon={Search} variant="outline" size="sm" onPress={() => void search()} loading={searching} />
          {value.other ? (
            <View className="mt-2 flex-row items-center gap-1.5">
              <Check size={14} color={colors.success} />
              <Text className="font-body-semibold text-[13px] text-success">
                {value.other.label} ({value.other.lat.toFixed(2)}°, {value.other.lng.toFixed(2)}°)
              </Text>
            </View>
          ) : notFound ? (
            <Caption className="mt-2">{j.noPlaces}</Caption>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
