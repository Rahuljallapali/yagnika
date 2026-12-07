import {
  formatDateIST,
  formatTimeIST,
  formatTimeOnDayIST,
  getPanchang,
  recommendPoojas,
  todayIST,
  type Pooja,
  type TimeWindow,
} from '@yagnika/shared';
import { router } from 'expo-router';
import { ChevronRight, LocateFixed, MapPin, Sunrise, Sunset } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { TempleArchCard } from './brand/TempleArch';
import { OrnateDivider } from './brand/Divider';
import { Badge } from './ui/Card';
import { Caption, Overline } from './ui/Text';
import type { Coords, LocationStatus } from '@/hooks/useDeviceLocation';
import { haptic } from '@/lib/haptics';
import { colors, fontFamily } from '@/lib/theme';

const range = (w: TimeWindow) => `${formatTimeIST(w.start)} – ${formatTimeIST(w.end)}`;

function Element({ label, value, sub, until }: { label: string; value: string; sub?: string; until: string }) {
  return (
    <View className="mb-3 w-1/2 pr-2">
      <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-gold-deep">{label}</Text>
      <Text className="font-display text-[17px] leading-6 text-sandalwood" numberOfLines={1}>
        {value}
      </Text>
      {sub ? <Text className="font-body-medium text-[11px] text-saffron-dark">{sub}</Text> : null}
      <Text className="font-body text-[11px] text-muted">till {until}</Text>
    </View>
  );
}

function Kaal({ label, window, tone }: { label: string; window: TimeWindow; tone: 'avoid' | 'good' }) {
  const good = tone === 'good';
  return (
    <View
      className="mb-2 flex-row items-center justify-between rounded-xl border px-3 py-2"
      style={{
        borderColor: good ? 'rgba(21,128,61,0.35)' : 'rgba(185,28,28,0.3)',
        backgroundColor: good ? 'rgba(21,128,61,0.07)' : 'rgba(185,28,28,0.06)',
      }}>
      <View className="flex-row items-center gap-2">
        <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: good ? colors.success : colors.danger }} />
        <Text className="font-body-semibold text-[13px] text-sandalwood">{label}</Text>
      </View>
      <Text className="font-body-bold text-[13px]" style={{ color: good ? colors.success : colors.danger }}>
        {range(window)}
      </Text>
    </View>
  );
}

interface PanchangCardProps {
  coords: Coords | null;
  place: string | null;
  locationStatus: LocationStatus;
  onRequestLocation: () => void;
  poojas: Pick<Pooja, 'slug' | 'name'>[];
}

/** Today's Panchang at the device location (or the engine's default, New Delhi). */
export function PanchangCard({ coords, place, locationStatus, onRequestLocation, poojas }: PanchangCardProps) {
  const today = todayIST();
  const p = useMemo(
    () => (coords ? getPanchang(today, coords.lat, coords.lng) : getPanchang(today)),
    [today, coords],
  );
  const recs = useMemo(() => {
    const bySlug = new Map(poojas.map((x) => [x.slug, x]));
    const seen = new Set<string>();
    return recommendPoojas(p)
      .filter((r) => bySlug.has(r.slug) && !seen.has(r.slug) && seen.add(r.slug))
      .map((r) => ({ ...r, name: bySlug.get(r.slug)!.name }));
  }, [p, poojas]);

  const locationLabel = coords
    ? (place ?? `${coords.lat.toFixed(2)}°, ${coords.lng.toFixed(2)}°`)
    : locationStatus === 'loading'
      ? 'Locating you…'
      : 'New Delhi (default)';

  return (
    <TempleArchCard>
      <View className="flex-row items-start justify-between">
        <View className="flex-1">
          <Overline>Today’s Panchang</Overline>
          <Text className="mt-0.5 font-heading text-lg text-sandalwood">{formatDateIST(new Date())}</Text>
          <Text className="font-display-italic text-sm text-saffron-dark">
            {p.vara} · {p.tithi.paksha} Paksha
          </Text>
        </View>
        <Pressable
          onPress={() => {
            haptic.tap();
            onRequestLocation();
          }}
          accessibilityRole="button"
          accessibilityLabel="Use my location for the Panchang"
          className="max-w-[46%] flex-row items-center gap-1 rounded-full border border-gold/60 bg-parchment px-2.5 py-1">
          {coords ? <MapPin size={12} color={colors.saffronDark} /> : <LocateFixed size={12} color={colors.saffronDark} />}
          <Text numberOfLines={1} className="font-body-semibold text-[11px] text-sandalwood">
            {locationLabel}
          </Text>
        </Pressable>
      </View>

      <View className="mt-3 flex-row items-center justify-between rounded-xl bg-parchment px-3 py-2">
        <View className="flex-row items-center gap-1.5">
          <Sunrise size={16} color={colors.gold} />
          <Text className="font-body-semibold text-[13px] text-sandalwood">{formatTimeIST(p.sunrise)}</Text>
        </View>
        <Text className="font-body text-[11px] text-muted">Moon in {p.moonRashi}</Text>
        <View className="flex-row items-center gap-1.5">
          <Sunset size={16} color={colors.saffronDark} />
          <Text className="font-body-semibold text-[13px] text-sandalwood">{formatTimeIST(p.sunset)}</Text>
        </View>
      </View>

      <View className="mt-3 flex-row flex-wrap">
        <Element label="Tithi" value={p.tithi.label} sub={`${p.tithi.paksha} Paksha`} until={formatTimeOnDayIST(p.tithi.endsAt, p.date)} />
        <Element label="Nakshatra" value={p.nakshatra.name} sub={`Deity: ${p.nakshatra.deity}`} until={formatTimeOnDayIST(p.nakshatra.endsAt, p.date)} />
        <Element
          label="Yoga"
          value={p.yoga.name}
          sub={p.yoga.auspicious ? 'Auspicious' : 'Avoid new beginnings'}
          until={formatTimeOnDayIST(p.yoga.endsAt, p.date)}
        />
        <Element label="Karana" value={p.karana.name} until={formatTimeOnDayIST(p.karana.endsAt, p.date)} />
      </View>

      <Kaal label="Abhijit Muhurat" window={p.abhijitMuhurat} tone="good" />
      <Kaal label="Rahu Kaal" window={p.rahuKaal} tone="avoid" />
      <Kaal label="Yamaganda" window={p.yamaganda} tone="avoid" />

      <OrnateDivider style={{ marginVertical: 10 }} />
      <Overline className="mb-2">Recommended today</Overline>
      {recs.length === 0 ? (
        <Caption className="text-[13px]">
          No pooja is specially indicated today. Any muhurat outside Rahu Kaal and Yamaganda is suitable.
        </Caption>
      ) : (
        recs.map((r) => (
          <Pressable
            key={r.slug}
            onPress={() => {
              haptic.tap();
              router.push({ pathname: '/pooja/[slug]', params: { slug: r.slug } });
            }}
            className="mb-2 flex-row items-center rounded-xl border border-line bg-white px-3 py-2.5 active:opacity-80">
            <View className="flex-1 pr-2">
              <Text className="font-body-bold text-sm text-sandalwood">{r.name}</Text>
              <Text className="font-body text-xs leading-4 text-muted">{r.reason}</Text>
            </View>
            <Badge label="Book" tone="saffron" />
            <ChevronRight size={16} color={colors.saffron} style={{ marginLeft: 4 }} />
          </Pressable>
        ))
      )}
      {!coords && locationStatus === 'denied' ? (
        <Text style={{ fontFamily: fontFamily.body }} className="mt-1 text-[11px] text-muted">
          Location permission is off, so timings are for New Delhi. Tap the location chip to retry.
        </Text>
      ) : null}
    </TempleArchCard>
  );
}
