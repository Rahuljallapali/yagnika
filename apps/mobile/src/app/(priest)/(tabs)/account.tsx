import { brand, VERIFICATION_LABEL } from '@yagnika/shared';
import { router } from 'expo-router';
import { BadgeCheck, FilePenLine, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { PriestAvatar } from '@/components/PriestCard';
import { OrnateDivider } from '@/components/brand/Divider';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { RatingSummary } from '@/components/ui/Stars';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, H2, Mantra, Overline } from '@/components/ui/Text';
import { setPriestAvailability } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { usePriest } from '@/providers/PriestProvider';

export default function PriestAccount() {
  const { signOut, profile } = useAuth();
  const { priest, setPriest } = usePriest();
  const [toggling, setToggling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  if (!priest) return null;

  const toggle = async (v: boolean) => {
    setToggling(true);
    setError(null);
    try {
      setPriest(await setPriestAvailability(v));
      haptic.success();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setToggling(false);
    }
  };

  const doSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/sign-in');
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <Screen inTabs header={<AppHeader title="Profile" back={false} logo />}>
      <View className="items-center pt-2">
        <PriestAvatar name={priest.full_name} size={88} />
        <View className="mt-3 flex-row items-center gap-1.5">
          <H2 className="text-center">{priest.full_name}</H2>
          <BadgeCheck size={20} color={colors.success} />
        </View>
        <View className="mt-1 flex-row items-center gap-3">
          <RatingSummary avg={priest.rating_avg} count={priest.rating_count} />
          <Badge label={VERIFICATION_LABEL[priest.verification_status]} tone="success" />
        </View>
        {profile?.email ? <Caption className="mt-1">{profile.email}</Caption> : null}
      </View>

      {error ? (
        <View className="mt-3">
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        </View>
      ) : null}

      <Card className="mt-5 flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-body-bold text-[15px] text-sandalwood">Available for bookings</Text>
          <Caption>When off, devotees can’t pick you and Auto-Assign skips you.</Caption>
        </View>
        <Switch value={priest.is_available} disabled={toggling} onValueChange={(v) => void toggle(v)} trackColor={{ true: colors.success, false: colors.line }} thumbColor={colors.white} />
      </Card>

      <Card className="mt-4">
        <Overline className="mb-1">Your profile</Overline>
        <Row label="Mobile" value={`+91 ${priest.phone}`} />
        {priest.gotra ? <Row label="Gotra" value={priest.gotra} /> : null}
        {priest.vedic_qualification ? <Row label="Qualification" value={priest.vedic_qualification} /> : null}
        {priest.vedic_school ? <Row label="Pathshala" value={priest.vedic_school} /> : null}
        <Row label="Experience" value={`${priest.years_experience} years`} />
        <Row label="Languages" value={priest.languages.join(', ') || '—'} />
        <Row label="Base" value={`${priest.base_city} · ${priest.service_radius_km} km radius`} />
        <Row label="Poojas" value={priest.specializations.length ? `${priest.specializations.length} selected` : 'All poojas'} />
        <Row label="Completed on Yagnika" value={String(priest.completed_count)} />
        <Button
          title="Edit profile"
          icon={FilePenLine}
          variant="outline"
          className="mt-3"
          onPress={() => router.push({ pathname: '/onboarding', params: { mode: 'edit' } })}
        />
      </Card>

      <Button title="Sign out" icon={LogOut} variant="outline" className="mt-6" loading={signingOut} onPress={() => void doSignOut()} />
      <OrnateDivider style={{ marginTop: 28 }} />
      <Mantra className="text-center">{brand.mantra}</Mantra>
      <Caption className="mt-1 text-center">{brand.mantraMeaning}</Caption>
    </Screen>
  );
}
