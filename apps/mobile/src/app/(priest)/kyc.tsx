import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { LogOut, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';

import { KycForm, KycSummary } from '@/components/priest/KycForm';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, LoadingView } from '@/components/ui/States';
import { Caption, H2 } from '@/components/ui/Text';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';
import { colors } from '@/lib/theme';

/**
 * KYC & payout account. `?flow=onboarding` is step 2 of Pandit onboarding (continues to the
 * activation screen); otherwise it is opened from the account tab / activation checklist.
 */
export default function PriestKycScreen() {
  const { t } = useI18n();
  const K = t.kyc;
  const params = useLocalSearchParams<{ flow?: string }>();
  const onboarding = params.flow === 'onboarding';
  const { userId, signOut } = useAuth();
  const { priest, loading, kyc, kycLoading, setKyc, active } = usePriest();
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);

  if (loading || kycLoading) return <LoadingView />;
  if (!priest || !userId) return <Redirect href="/onboarding" />;

  const showForm = !kyc || editing;
  const done = () => {
    if (onboarding) router.replace(active ? '/leads' : '/activation');
    else if (router.canGoBack()) router.back();
    else router.replace(active ? '/account' : '/activation');
  };

  return (
    <Screen
      header={
        onboarding ? (
          <AppHeader
            title={K.title}
            subtitle={K.stepLabel}
            back={false}
            logo
            right={<Button title={t.app.signOut} icon={LogOut} variant="ghost" size="sm" block={false} onPress={() => void signOut()} />}
          />
        ) : (
          <AppHeader title={K.title} fallback={active ? '/account' : '/activation'} />
        )
      }>
      <View className="mb-4">
        {onboarding ? <H2>{K.title}</H2> : null}
        <Caption className="mt-1 text-[13px]">{K.intro}</Caption>
      </View>
      {saved ? (
        <Banner tone="success">
          <BannerText tone="success">{K.saved}</BannerText>
        </Banner>
      ) : null}
      {showForm ? (
        <KycForm
          key={kyc?.updated_at ?? 'new'}
          userId={userId}
          existing={kyc}
          saveLabel={onboarding ? K.saveContinue : K.save}
          onSaved={(row) => {
            setKyc(row);
            setEditing(false);
            setSaved(true);
            if (onboarding) done();
          }}
        />
      ) : kyc ? (
        <>
          <Card className="mb-4">
            <View className="mb-2 flex-row items-center gap-2">
              <ShieldCheck size={18} color={colors.success} />
              <Caption className="flex-1 text-success">{K.checklistDone}</Caption>
            </View>
            <KycSummary
              kyc={kyc}
              onEdit={() => {
                setSaved(false);
                setEditing(true);
              }}
            />
          </Card>
          <Button title={onboarding ? t.common.continue : t.common.done} onPress={done} />
        </>
      ) : null}
    </Screen>
  );
}
