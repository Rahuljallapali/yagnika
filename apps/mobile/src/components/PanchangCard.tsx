import {
  formatTimeIST,
  getPanchang,
  localized,
  localizePanchang,
  panchangShareCard,
  MUHURAT_QUALITY_LABELS,
  PANCHANG_LABELS,
  recommendPoojas,
  todayIST,
  type Pooja,
  type TimeWindow,
} from '@yagnika/shared';
import { router } from 'expo-router';
import { ChevronRight, LocateFixed, MapPin, Sunrise, Sunset } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { OrnateDivider } from './brand/Divider';
import { TempleArchCard } from './brand/TempleArch';
import { Text } from './ui/AppText';
import { Badge } from './ui/Card';
import { Caption, Overline } from './ui/Text';
import { ShareButton } from './share/ShareButton';
import type { Coords, LocationStatus } from '@/hooks/useDeviceLocation';
import { formatDateL, formatDayLongL, formatTimeOnDayL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const range = (w: TimeWindow) => `${formatTimeIST(w.start)} – ${formatTimeIST(w.end)}`;

function Element({ label, value, sub, until }: { label: string; value: string; sub?: string; until: string }) {
  return (
    <View className="mb-3 w-1/2 pr-2">
      <Text className="font-body-bold text-[10px] uppercase tracking-[1.5px] text-gold-deep">{label}</Text>
      <Text className="font-display text-[17px] leading-6 text-sandalwood" numberOfLines={1}>
        {value}
      </Text>
      {sub ? <Text className="font-body-medium text-[11px] text-saffron-dark">{sub}</Text> : null}
      <Text className="font-body text-[11px] text-muted">{until}</Text>
    </View>
  );
}

function Kaal({ label, window, tone }: { label: string; window: TimeWindow; tone: 'avoid' | 'good' }) {
  const good = tone === 'good';
  return (
    <View
      className="mb-2 flex-row items-center justify-between rounded-xl border px-3 py-2"
      style={{ borderColor: good ? 'rgba(21,128,61,0.35)' : 'rgba(185,28,28,0.3)', backgroundColor: good ? 'rgba(21,128,61,0.07)' : 'rgba(185,28,28,0.06)' }}>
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
  poojas: Pick<Pooja, 'slug' | 'name' | 'translations'>[];
}

/** Today's Panchang at the device location (or the engine's default, New Delhi), in the app language. */
export function PanchangCard({ coords, place, locationStatus, onRequestLocation, poojas }: PanchangCardProps) {
  const { t, fmt, locale } = useI18n();
  const PL = PANCHANG_LABELS[locale];
  const today = todayIST();
  const p = useMemo(() => (coords ? getPanchang(today, coords.lat, coords.lng) : getPanchang(today)), [today, coords]);
  const n = useMemo(() => localizePanchang(p, locale), [p, locale]);
  const recs = useMemo(() => {
    const bySlug = new Map(poojas.map((x) => [x.slug, x]));
    const seen = new Set<string>();
    return recommendPoojas(p)
      .filter((r) => bySlug.has(r.slug) && !seen.has(r.slug) && seen.add(r.slug))
      .map((r) => ({ slug: r.slug, reason: r.reasons[locale], name: localized(bySlug.get(r.slug)!, 'name', locale) }));
  }, [p, poojas, locale]);

  const until = (d: Date) => fmt(t.panchang.till, { time: formatTimeOnDayL(d, p.date, locale) });
  const locationLabel = coords
    ? (place ?? `${coords.lat.toFixed(2)}°, ${coords.lng.toFixed(2)}°`)
    : locationStatus === 'loading'
      ? t.panchangApp.locating
      : t.panchangApp.defaultPlace;

  return (
    <TempleArchCard>
      <View className="flex-row items-start justify-between">
        <View className="flex-1">
          <Overline>{t.panchang.aajKa}</Overline>
          <Text className="mt-0.5 font-heading text-lg text-sandalwood">{formatDateL(new Date(), locale)}</Text>
          <Text className="font-display-italic text-sm text-saffron-dark">
            {n.vara} · {n.paksha}
          </Text>
        </View>
        <Pressable
          onPress={() => {
            haptic.tap();
            onRequestLocation();
          }}
          accessibilityRole="button"
          accessibilityLabel={t.panchang.useMyLocation}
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
        <Text className="font-body text-[11px] text-muted">
          {t.panchang.moonIn} {n.moonRashi}
        </Text>
        <View className="flex-row items-center gap-1.5">
          <Sunset size={16} color={colors.saffronDark} />
          <Text className="font-body-semibold text-[13px] text-sandalwood">{formatTimeIST(p.sunset)}</Text>
        </View>
      </View>

      <View className="mt-3 flex-row flex-wrap">
        <Element label={PL.tithi} value={n.tithi} sub={n.paksha} until={until(p.tithi.endsAt)} />
        <Element
          label={PL.nakshatra}
          value={n.nakshatra}
          sub={locale === 'en' ? fmt(t.panchangApp.deity, { name: p.nakshatra.deity }) : undefined}
          until={until(p.nakshatra.endsAt)}
        />
        <Element
          label={PL.yoga}
          value={n.yoga}
          sub={p.yoga.auspicious ? MUHURAT_QUALITY_LABELS[locale].AUSPICIOUS : t.panchangApp.avoidNew}
          until={until(p.yoga.endsAt)}
        />
        <Element label={PL.karana} value={n.karana} until={until(p.karana.endsAt)} />
      </View>

      <Kaal label={PL.abhijit} window={p.abhijitMuhurat} tone="good" />
      <Kaal label={PL.rahuKaal} window={p.rahuKaal} tone="avoid" />
      <Kaal label={PL.yamaganda} window={p.yamaganda} tone="avoid" />

      <OrnateDivider style={{ marginVertical: 10 }} />
      <Overline className="mb-2">{t.panchang.recommended}</Overline>
      {recs.length === 0 ? (
        <Caption className="text-[13px]">{t.panchang.noRecommendation}</Caption>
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
            <Badge label={t.panchangApp.book} tone="saffron" />
            <ChevronRight size={16} color={colors.saffron} style={{ marginLeft: 4 }} />
          </Pressable>
        ))
      )}
      {!coords && locationStatus === 'denied' ? <Text className="mt-1 font-body text-[11px] text-muted">{t.panchangApp.deniedNote}</Text> : null}
      <View className="mt-2 items-center">
        <ShareButton
          card={() =>
            panchangShareCard({
              iso: today,
              lat: coords?.lat ?? 28.6139,
              lng: coords?.lng ?? 77.209,
              locale,
              eyebrow: t.panchang.aajKa,
              dateLabel: formatDayLongL(today, locale),
              place: locationLabel,
            })
          }
        />
      </View>
      <Pressable
        accessibilityRole="link"
        onPress={() => {
          haptic.tap();
          router.push({ pathname: '/bhakti', params: { section: 'panchangam' } });
        }}
        className="mt-2 flex-row items-center justify-center gap-1 rounded-full border border-gold/60 bg-parchment py-2 active:opacity-80">
        <Text className="font-body-bold text-[13px] text-saffron-dark">{t.calendar.eyebrow}</Text>
        <ChevronRight size={15} color={colors.saffronDark} />
      </Pressable>
    </TempleArchCard>
  );
}
