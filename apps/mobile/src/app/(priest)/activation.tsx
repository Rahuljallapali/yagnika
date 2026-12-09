import { formatINR, VERIFICATION_LABEL_I18N } from '@yagnika/shared';
import { Redirect, router } from 'expo-router';
import { BadgeCheck, CircleCheck, FilePenLine, Hourglass, IdCard, LogOut, ShieldAlert, Wallet } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { IdProofPicker, type PickedFile } from '@/components/IdProofPicker';
import { DeleteAccountCard, LegalLinks } from '@/components/Legal';
import { BlockedNotice } from '@/components/Notices';
import { PaymentSheet } from '@/components/PaymentSheet';
import { SupportLink } from '@/components/support/Support';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/UpiStatus';
import { Diya } from '@/components/brand/Diya';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, InlineLoader, LoadingView } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { usePayment } from '@/hooks/usePayment';
import { formatDateTimeL } from '@/i18n/format';
import { fetchSettings, uploadIdProof, upsertMyPriestProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';
import { usePriest } from '@/providers/PriestProvider';

const FLIP_POLL_MS = 3000;
const FLIP_TIMEOUT_MS = 3 * 60 * 1000;

function Step({ done, active, title, body }: { done: boolean; active: boolean; title: string; body: string }) {
  return (
    <View className="mb-3 flex-row">
      <View
        className="h-7 w-7 items-center justify-center rounded-full border-2"
        style={{ borderColor: done || active ? colors.saffron : colors.line, backgroundColor: done ? colors.saffron : colors.white }}>
        {done ? <CircleCheck size={16} color={colors.white} /> : <Text className="font-body-bold text-xs text-saffron-dark">•</Text>}
      </View>
      <View className="ml-3 flex-1">
        <Text className="font-body-bold text-[14px]" style={{ color: done || active ? colors.sandalwood : colors.muted }}>
          {title}
        </Text>
        <Caption>{body}</Caption>
      </View>
    </View>
  );
}

/** Fee → webhook flip → admin review → active; also the suspended and blocked states. */
export default function PriestActivation() {
  const { t, fmt, locale } = useI18n();
  const G = t.gate;
  const A = t.activationApp;
  const { userId, signOut, profile } = useAuth();
  const { priest, loading, active, refresh, setPriest, kyc, refreshKyc } = usePriest();
  const settings = useAsync(fetchSettings, []);
  const payment = usePayment();
  const upi = useUpiStatus(userId ? { purpose: 'PRIEST_ONBOARDING', userId } : null, priest?.is_verified_paid);
  const [awaitingFlip, setAwaitingFlip] = useState(false);
  const [flipTimedOut, setFlipTimedOut] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [newProof, setNewProof] = useState<PickedFile | null>(null);
  const [resubmitting, setResubmitting] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const startedAt = useRef(0);

  // After a captured onboarding payment, wait for the webhook to flip `is_verified_paid`
  // (realtime via PriestProvider, with this polling fallback).
  useEffect(() => {
    if (!awaitingFlip) return;
    if (priest?.is_verified_paid) {
      setAwaitingFlip(false);
      return;
    }
    startedAt.current = startedAt.current || Date.now();
    const timer = setInterval(() => {
      if (Date.now() - startedAt.current > FLIP_TIMEOUT_MS) {
        setAwaitingFlip(false);
        setFlipTimedOut(true);
        return;
      }
      void refresh();
    }, FLIP_POLL_MS);
    return () => clearInterval(timer);
  }, [awaitingFlip, priest?.is_verified_paid, refresh]);

  if (loading) return <LoadingView />;
  if (!priest) return <Redirect href="/onboarding" />;
  if (active) return <Redirect href="/leads" />;

  // The joining fee always comes from platform_settings (Admin → Settings).
  const fee = settings.data?.priest_onboarding_fee;
  const suspended = priest.verification_status === 'SUSPENDED';

  const pay = async () => {
    setFlipTimedOut(false);
    const outcome = await payment.pay({ purpose: 'PRIEST_ONBOARDING' });
    if (outcome === 'CAPTURED' || outcome === 'TIMEOUT') {
      startedAt.current = Date.now();
      setAwaitingFlip(true);
      void refresh();
    }
  };

  const onPullRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refresh(), refreshKyc(), settings.reload({ silent: true })]);
    setRefreshing(false);
  };

  const resubmit = async () => {
    if (!newProof || !userId) return;
    setResubmitting(true);
    setMessage(null);
    try {
      const path = await uploadIdProof(userId, newProof);
      const row = await upsertMyPriestProfile({
        fullName: priest.full_name,
        phone: priest.phone,
        gotra: priest.gotra ?? '',
        vedicSchool: priest.vedic_school ?? '',
        vedicQualification: priest.vedic_qualification ?? '',
        languages: priest.languages,
        specializations: priest.specializations,
        yearsExperience: priest.years_experience,
        bio: priest.bio ?? '',
        baseCity: priest.base_city,
        lat: priest.base_lat,
        lng: priest.base_lng,
        serviceRadiusKm: priest.service_radius_km,
        idProofPath: path,
      });
      setPriest(row);
      setNewProof(null);
      haptic.success();
      setMessage({ tone: 'success', text: A.resubmitted });
    } catch (e) {
      haptic.error();
      setMessage({ tone: 'error', text: e instanceof Error && e.message === 'ID_PROOF_TOO_LARGE' ? t.priestForm.errSize : errorMessage(e) });
    } finally {
      setResubmitting(false);
    }
  };

  const paid = priest.is_verified_paid;
  const status = priest.verification_status;

  return (
    <Screen
      header={
        <AppHeader
          title={suspended ? G.suspendedTitle : A.title}
          subtitle={suspended ? undefined : paid ? fmt(A.stepStatus, { status: VERIFICATION_LABEL_I18N[locale][status] }) : A.stepFee}
          back={false}
          logo
          right={<Button title={t.app.signOut} icon={LogOut} variant="ghost" size="sm" block={false} onPress={() => void signOut()} />}
        />
      }
      refreshing={refreshing}
      onRefresh={() => void onPullRefresh()}>
      {profile?.is_blocked ? (
        <View className="mb-4">
          <BlockedNotice reason={profile.blocked_reason} />
        </View>
      ) : null}

      {suspended ? (
        <Card className="items-center">
          <ShieldAlert size={44} color={colors.danger} />
          <H2 className="mt-3 text-center">{G.suspendedTitle}</H2>
          <Body className="mt-2 text-center text-sandalwood-soft">{G.suspendedText}</Body>
          {priest.verification_notes ? (
            <View className="mt-4 self-stretch rounded-xl border border-danger/30 bg-danger/10 px-4 py-3">
              <Text className="font-body-bold text-[13px] text-danger">{G.suspendedNotes}</Text>
              <Text className="mt-1 font-body text-[13px] leading-5 text-danger">{priest.verification_notes}</Text>
            </View>
          ) : null}
          <Button title={G.viewEarnings} icon={Wallet} variant="outline" className="mt-5" onPress={() => router.push('/payouts')} />
        </Card>
      ) : (
        <>
          <TempleArchCard style={{ marginBottom: 16 }}>
            <Overline className="mb-3">{A.pathTitle}</Overline>
            <Step done active={false} title={A.profileSubmitted} body={`${priest.full_name} · ${priest.base_city}`} />
            <Step done={!!kyc} active={!kyc} title={A.kycStep} body={kyc ? t.kyc.checklistDone : t.kyc.checklistTodo} />
            <Step done={paid} active={!!kyc && !paid} title={G.feeTitle} body={paid ? A.feePaid : A.feeCovers} />
            <Step done={status === 'APPROVED'} active={paid && status !== 'APPROVED'} title={A.adminStep} body={status === 'REJECTED' ? A.actionNeeded : A.adminReview} />
            <Button
              title={kyc ? t.kyc.edit : t.kyc.complete}
              icon={IdCard}
              variant={kyc ? 'ghost' : 'primary'}
              size="sm"
              className="mt-1"
              onPress={() => router.push('/kyc')}
            />
          </TempleArchCard>

          {message ? (
            <Banner tone={message.tone}>
              <BannerText tone={message.tone}>{message.text}</BannerText>
            </Banner>
          ) : null}

          {!paid ? (
            awaitingFlip ? (
              <Card className="items-center">
                <Diya size={40} />
                <H2 className="mt-3 text-center text-lg">{G.activating}</H2>
                <Caption className="mt-1 text-center">{G.activatingText}</Caption>
              </Card>
            ) : (
              <Card>
                <View className="flex-row items-center gap-2">
                  <Wallet size={20} color={colors.saffron} />
                  <Overline>{A.feeLabel}</Overline>
                </View>
                {settings.loading ? (
                  <InlineLoader />
                ) : fee ? (
                  <Text className="mt-2 font-heading text-[34px] text-sandalwood">{formatINR(fee)}</Text>
                ) : (
                  <Caption className="mt-2 text-danger">{settings.error ?? A.feeUnavailable}</Caption>
                )}
                <Caption className="mb-1 text-[13px]">{G.feeText}</Caption>
                <Caption className="mb-3 text-[13px]">
                  {fmt(A.noCommission, { pct: settings.data?.commission_percent ?? 20, rest: 100 - (settings.data?.commission_percent ?? 20) })}
                </Caption>
                {A.perks.map((p) => (
                  <View key={p} className="mb-1.5 flex-row items-center gap-2">
                    <BadgeCheck size={15} color={colors.success} />
                    <Body className="text-[14px]">{p}</Body>
                  </View>
                ))}
                {flipTimedOut ? (
                  <Banner tone="warn">
                    <BannerText tone="warn">{A.flipTimeout}</BannerText>
                  </Banner>
                ) : null}
                {upi.pending || upi.rejected ? <UpiStatusNote status={upi} kind="fee" className="mt-3" /> : null}
                {upi.pending ? null : (
                  <>
                    <Button
                      title={fee ? fmt(G.pay, { amount: formatINR(fee) }) : A.payPlain}
                      className="mt-3"
                      disabled={!fee || !!profile?.is_blocked}
                      loading={payment.busy}
                      onPress={() => void pay()}
                    />
                    <Caption className="mt-2 text-center">{G.razorpay}</Caption>
                  </>
                )}
              </Card>
            )
          ) : status === 'PENDING' ? (
            <Card className="items-center">
              <Hourglass size={34} color={colors.gold} />
              <H2 className="mt-3 text-center text-lg">{G.reviewTitle}</H2>
              <Caption className="mt-1 text-center text-[13px]">
                {G.reviewText}
                {priest.paid_at ? ` ${fmt(G.paidOn, { date: formatDateTimeL(priest.paid_at, locale) })}` : ''}
              </Caption>
              {!priest.id_proof_path ? (
                <View className="mt-4 self-stretch">
                  <Banner tone="warn">
                    <Text className="font-body-bold text-[13px] text-sandalwood">{G.idMissing}</Text>
                    <BannerText tone="warn">{G.idMissingText}</BannerText>
                  </Banner>
                  <IdProofPicker value={newProof} onChange={setNewProof} existingPath={null} />
                  <Button title={A.submitId} className="mt-3" disabled={!newProof} loading={resubmitting} onPress={() => void resubmit()} />
                </View>
              ) : null}
            </Card>
          ) : status === 'REJECTED' ? (
            <Card>
              <View className="flex-row items-center gap-2">
                <ShieldAlert size={20} color={colors.danger} />
                <Text className="font-body-bold text-[15px] text-danger">{G.rejectedTitle}</Text>
              </View>
              <Text className="mt-2 font-body-semibold text-[13px] text-sandalwood">{G.notes}</Text>
              <Body className="mt-1">{priest.verification_notes ?? A.defaultRejected}</Body>
              <Caption className="mt-2 text-[13px]">{G.rejectedText}</Caption>
              <View className="mt-4">
                <IdProofPicker value={newProof} onChange={setNewProof} existingPath={null} />
              </View>
              <Button title={A.resubmit} className="mt-3" disabled={!newProof} loading={resubmitting} onPress={() => void resubmit()} />
            </Card>
          ) : null}

          <Button title={A.editDetails} icon={FilePenLine} variant="outline" className="mt-4" onPress={() => router.push({ pathname: '/onboarding', params: { mode: 'edit' } })} />
        </>
      )}

      <SupportLink className="mt-4" />
      <LegalLinks />
      <DeleteAccountCard />
      <PaymentSheet
        payment={payment}
        onClose={() => {
          payment.close();
          upi.reload();
        }}
      />
    </Screen>
  );
}
