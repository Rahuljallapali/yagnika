import { brand, VERIFICATION_LABEL_I18N } from '@yagnika/shared';
import { router } from 'expo-router';
import { BadgeCheck, ChevronRight, FilePenLine, History, IdCard, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { AvatarUpload } from '@/components/AvatarUpload';
import { NotifySettingsCard } from '@/components/notify/NotifySettingsCard';
import { DaysOffCard } from '@/components/priest/DaysOffCard';
import { GalleryEditor } from '@/components/priest/GalleryEditor';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { DeleteAccountCard, LegalLinks } from '@/components/Legal';
import { BlockedNotice } from '@/components/Notices';
import { OrnateDivider } from '@/components/brand/Divider';
import { KycSummary } from '@/components/priest/KycForm';
import { SupportLink } from '@/components/support/Support';
import { Text } from '@/components/ui/AppText';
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
import { languageName } from '@/i18n';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';

export default function PriestAccount() {
  const { t, fmt, locale } = useI18n();
  const { signOut, profile } = useAuth();
  const { priest, setPriest, kyc } = usePriest();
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
    <Screen inTabs header={<AppHeader title={t.priestForm.profileTitle} back={false} logo />}>
      <View className="items-center pt-2">
        <View className="flex-row items-center gap-1.5">
          <H2 className="text-center">{priest.full_name}</H2>
          <BadgeCheck size={20} color={colors.success} />
        </View>
        <View className="mt-1 flex-row items-center gap-3">
          <RatingSummary avg={priest.rating_avg} count={priest.rating_count} />
          <Badge label={VERIFICATION_LABEL_I18N[locale][priest.verification_status]} tone="success" />
        </View>
        {profile?.email ? <Caption className="mt-1">{profile.email}</Caption> : null}
      </View>

      {profile?.is_blocked ? (
        <View className="mt-3">
          <BlockedNotice reason={profile.blocked_reason} compact />
        </View>
      ) : null}
      {error ? (
        <View className="mt-3">
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        </View>
      ) : null}

      <Card className="mt-4">
        <Overline className="mb-3">{t.priestForm.photo}</Overline>
        <AvatarUpload name={priest.full_name} hint={t.priestForm.photoHint} />
      </Card>

      {Array.isArray(priest.gallery) ? (
        <Card className="mt-4">
          <Overline className="mb-1">{t.priestForm.galleryTitle}</Overline>
          <Caption className="mb-3">{t.priestForm.galleryHint}</Caption>
          <GalleryEditor />
        </Card>
      ) : null}

      <Card className="mt-4 flex-row items-center justify-between">
        <View className="flex-1 pr-3">
          <Text className="font-body-bold text-[15px] text-sandalwood">{t.accountApp.available}</Text>
          <Caption>{t.accountApp.availableHint}</Caption>
        </View>
        <Switch value={priest.is_available} disabled={toggling} onValueChange={(v) => void toggle(v)} trackColor={{ true: colors.success, false: colors.line }} thumbColor={colors.white} />
      </Card>

      <DaysOffCard priestId={priest.id} />

      <NotifySettingsCard />

      <Card className="mt-4">
        <Overline className="mb-1">{t.accountApp.yourProfile}</Overline>
        <Row label={t.priestForm.mobile} value={`+91 ${priest.phone}`} />
        <Caption className="-mt-1 mb-1">{t.priestForm.mobileHint}</Caption>
        {priest.gotra ? <Row label={t.priestForm.gotra} value={priest.gotra} /> : null}
        {priest.vedic_qualification ? <Row label={t.priestForm.qualification} value={priest.vedic_qualification} /> : null}
        {priest.vedic_school ? <Row label={t.priestCard.pathshala} value={priest.vedic_school} /> : null}
        <Row label={t.priestForm.years} value={fmt(t.accountApp.experience, { n: priest.years_experience })} />
        <Row label={t.priestForm.languages} value={priest.languages.map((l) => languageName(t, l)).join(', ') || '—'} />
        <Row label={t.priestForm.area} value={fmt(t.accountApp.base, { city: priest.base_city, km: priest.service_radius_km })} />
        <Row label={t.accountApp.poojas} value={priest.specializations.length ? fmt(t.accountApp.selected, { n: priest.specializations.length }) : t.priestCard.allPoojas} />
        <Row label={t.accountApp.completed} value={String(priest.completed_count)} />
        <Button title={t.accountApp.editProfile} icon={FilePenLine} variant="outline" className="mt-3" onPress={() => router.push({ pathname: '/onboarding', params: { mode: 'edit' } })} />
      </Card>

      <Card className="mt-4">
        <View className="mb-1 flex-row items-center gap-2">
          <IdCard size={16} color={colors.saffron} />
          <Overline className="flex-1">{t.kyc.title}</Overline>
        </View>
        {kyc ? (
          <KycSummary kyc={kyc} onEdit={() => router.push('/kyc')} />
        ) : (
          <>
            <Caption className="mb-2 text-danger">{t.kyc.checklistTodo}</Caption>
            <Button title={t.kyc.complete} icon={IdCard} size="sm" onPress={() => router.push('/kyc')} />
          </>
        )}
      </Card>

      <Pressable onPress={() => router.push('/past-jobs')} className="mt-4 flex-row items-center rounded-2xl border border-line bg-white p-4 active:opacity-80">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
          <History size={20} color={colors.saffron} />
        </View>
        <View className="ml-3 flex-1">
          <Text className="font-body-bold text-[15px] text-sandalwood">{t.earningsApp.pastJobs}</Text>
          <Caption>{t.earningsApp.pastJobsHint}</Caption>
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>

      <SupportLink className="mt-4" />

      <Card className="mt-4">
        <Overline className="mb-2">{t.language.appLanguage}</Overline>
        <LanguageSwitcher variant="list" />
      </Card>

      <LegalLinks />

      <Button title={t.app.signOut} icon={LogOut} variant="outline" className="mt-6" loading={signingOut} onPress={() => void doSignOut()} />
      <DeleteAccountCard />
      <OrnateDivider style={{ marginTop: 28 }} />
      <Mantra className="text-center">{brand.mantra}</Mantra>
      <Caption className="mt-1 text-center">{t.brand.mantraMeaning}</Caption>
    </Screen>
  );
}
