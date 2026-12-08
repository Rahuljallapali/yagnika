import type { NearbyPriest, PriestPublic } from '@yagnika/shared';
import { router } from 'expo-router';
import { BadgeCheck, ChevronRight, GraduationCap, Languages, MapPin } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { Text } from './ui/AppText';
import { RatingSummary } from './ui/Stars';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { languageName } from '@/i18n';
import { useI18n } from '@/providers/I18nProvider';

/** Round photo (profiles.avatar_url), or initials on sand when there is none / it fails to load. */
export function PriestAvatar({ name, url, size = 52 }: { name: string; url?: string | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  const initials = name
    .replace(/^(Pt\.|Pandit|Acharya|Shri|Sri)\s+/i, '')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
  const frame = {
    width: size,
    height: size,
    borderRadius: size / 2,
    backgroundColor: colors.sand,
    borderWidth: 2,
    borderColor: colors.gold,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    overflow: 'hidden' as const,
  };
  if (url && !failed) {
    return (
      <View style={frame}>
        <Image source={{ uri: url }} style={{ width: size, height: size }} resizeMode="cover" onError={() => setFailed(true)} accessibilityLabel={name} />
      </View>
    );
  }
  return (
    <View style={frame}>
      <Text style={{ fontFamily: 'Cinzel_700Bold', fontSize: size * 0.36, color: colors.vermilion }}>{initials}</Text>
    </View>
  );
}

interface PriestCardProps {
  priest: NearbyPriest | (PriestPublic & { distance_km?: number });
  selected?: boolean;
  onSelect?: () => void;
  /** show "View profile & reviews" link */
  showProfileLink?: boolean;
}

export function PriestCard({ priest, selected, onSelect, showProfileLink = true }: PriestCardProps) {
  const { t, fmt } = useI18n();
  const distance = 'distance_km' in priest && typeof priest.distance_km === 'number' ? priest.distance_km : null;
  const languageNames = priest.languages.map((l) => languageName(t, l));
  const body = (
    <>
      <View className="flex-row">
        <PriestAvatar name={priest.full_name} url={priest.avatar_url} />
        <View className="ml-3 flex-1">
          <View className="flex-row items-center gap-1">
            <Text numberOfLines={1} className="flex-shrink font-body-bold text-[15px] text-sandalwood">
              {priest.full_name}
            </Text>
            <BadgeCheck size={15} color={colors.success} />
          </View>
          <View className="mt-0.5 flex-row flex-wrap items-center gap-x-3">
            <RatingSummary avg={priest.rating_avg} count={priest.rating_count} />
            <Text className="font-body text-xs text-muted">{fmt(t.priestCard.experience, { years: priest.years_experience })}</Text>
            {distance !== null ? (
              <View className="flex-row items-center gap-0.5">
                <MapPin size={11} color={colors.saffronDark} />
                <Text className="font-body-bold text-xs text-saffron-dark">{fmt(t.common.km, { n: distance.toFixed(1) })}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
      {priest.vedic_qualification ? (
        <View className="mt-3 flex-row items-start gap-2">
          <GraduationCap size={14} color={colors.goldDeep} style={{ marginTop: 2 }} />
          <Text className="flex-1 font-body-medium text-[13px] text-ink">
            {priest.vedic_qualification}
            {priest.vedic_school ? <Text className="font-body text-muted">{` · ${priest.vedic_school}`}</Text> : null}
          </Text>
        </View>
      ) : null}
      {languageNames.length ? (
        <View className="mt-1.5 flex-row items-start gap-2">
          <Languages size={14} color={colors.goldDeep} style={{ marginTop: 2 }} />
          <Text className="flex-1 font-body text-[13px] text-ink">{languageNames.join(' · ')}</Text>
        </View>
      ) : null}
      {priest.gotra || priest.completed_count ? (
        <Text className="mt-1.5 font-body text-xs text-muted">
          {[priest.gotra ? fmt(t.priestCard.gotra, { gotra: priest.gotra }) : null, priest.completed_count ? fmt(t.priestCard.poojasDone, { n: priest.completed_count }) : null]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      ) : null}
      {showProfileLink ? (
        <Pressable
          hitSlop={6}
          onPress={() => {
            haptic.tap();
            router.push({ pathname: '/priest/[id]', params: { id: priest.id, km: distance !== null ? String(distance) : '' } });
          }}
          className="mt-3 flex-row items-center self-start">
          <Text className="font-body-bold text-[13px] text-saffron-dark">{t.tracker.viewProfile}</Text>
          <ChevronRight size={14} color={colors.saffronDark} />
        </Pressable>
      ) : null}
    </>
  );

  if (!onSelect) {
    return (
      <View className="mb-3 rounded-2xl border border-line bg-white p-4" style={cardShadow}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: !!selected }}
      onPress={() => {
        haptic.tap();
        onSelect();
      }}
      className="mb-3 rounded-2xl border-2 p-4"
      style={[cardShadow, { borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.sand : colors.white }]}>
      {body}
    </Pressable>
  );
}
