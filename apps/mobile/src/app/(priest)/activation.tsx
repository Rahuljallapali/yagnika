import { formatINR, VERIFICATION_LABEL } from '@yagnika/shared';
import { Redirect, router } from 'expo-router';
import { BadgeCheck, CircleCheck, FilePenLine, Hourglass, LogOut, ShieldAlert, Wallet } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

import { IdProofPicker, type PickedFile } from '@/components/IdProofPicker';
import { PaymentSheet } from '@/components/PaymentSheet';
import { Diya } from '@/components/brand/Diya';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, InlineLoader, LoadingView } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { usePayment } from '@/hooks/usePayment';
import { fetchSettings, uploadIdProof, upsertMyPriestProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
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

export default function PriestActivation() {
  const { userId, signOut } = useAuth();
  const { priest, loading, active, refresh, setPriest } = usePriest();
  const settings = useAsync(fetchSettings, []);
  const payment = usePayment();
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
    const t = setInterval(() => {
      if (Date.now() - startedAt.current > FLIP_TIMEOUT_MS) {
        setAwaitingFlip(false);
        setFlipTimedOut(true);
        return;
      }
      void refresh();
    }, FLIP_POLL_MS);
    return () => clearInterval(t);
  }, [awaitingFlip, priest?.is_verified_paid, refresh]);

  if (loading) return <LoadingView />;
  if (!priest) return <Redirect href="/onboarding" />;
  if (active) return <Redirect href="/leads" />;

  const fee = settings.data?.priest_onboarding_fee;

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
    await Promise.all([refresh(), settings.reload({ silent: true })]);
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
      setMessage({ tone: 'success', text: 'New ID proof submitted. Your profile is back in the review queue.' });
    } catch (e) {
      haptic.error();
      setMessage({ tone: 'error', text: errorMessage(e) });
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
          title="Activate your account"
          subtitle={`Step 2 of 2 · ${paid ? VERIFICATION_LABEL[status] : 'Verification fee'}`}
          back={false}
          logo
          right={<Button title="Sign out" icon={LogOut} variant="ghost" size="sm" block={false} onPress={() => void signOut()} />}
        />
      }
      refreshing={refreshing}
      onRefresh={() => void onPullRefresh()}>
      <TempleArchCard style={{ marginBottom: 16 }}>
        <Overline className="mb-3">Your path to receiving bookings</Overline>
        <Step done active={false} title="Profile submitted" body={`${priest.full_name} · ${priest.base_city}`} />
        <Step done={paid} active={!paid} title="One-time verification fee" body={paid ? 'Paid — thank you.' : 'Covers ID verification and onboarding.'} />
        <Step
          done={status === 'APPROVED'}
          active={paid && status !== 'APPROVED'}
          title="Admin verification"
          body={status === 'REJECTED' ? 'Action needed — see below.' : 'We review your ID proof and Vedic credentials.'}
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
            <H2 className="mt-3 text-center text-lg">Activating your account…</H2>
            <Caption className="mt-1 text-center">Payment received. Linking it to your Pandit profile — this takes a few seconds.</Caption>
          </Card>
        ) : (
          <Card>
            <View className="flex-row items-center gap-2">
              <Wallet size={20} color={colors.saffron} />
              <Overline>Onboarding & verification fee</Overline>
            </View>
            {settings.loading ? (
              <InlineLoader />
            ) : fee ? (
              <Text className="mt-2 font-heading text-[34px] text-sandalwood">{formatINR(fee)}</Text>
            ) : (
              <Caption className="mt-2 text-danger">{settings.error ?? 'Fee unavailable.'}</Caption>
            )}
            <Caption className="mb-3 text-[13px]">One-time. No commission is charged on your Dakshina or tips.</Caption>
            {['Verified badge on your profile', 'Nearby pooja requests on your Leads Radar', 'Direct requests from devotees', 'Digital Dakshina & tips'].map((p) => (
              <View key={p} className="mb-1.5 flex-row items-center gap-2">
                <BadgeCheck size={15} color={colors.success} />
                <Body className="text-[14px]">{p}</Body>
              </View>
            ))}
            {flipTimedOut ? (
              <Banner tone="warn">
                <BannerText tone="warn">
                  We have not received the bank confirmation yet. If money was debited, your account activates automatically — pull down to refresh.
                </BannerText>
              </Banner>
            ) : null}
            <Button
              title={fee ? `Pay ${formatINR(fee)} securely` : 'Pay verification fee'}
              className="mt-3"
              disabled={!fee}
              loading={payment.busy}
              onPress={() => void pay()}
            />
          </Card>
        )
      ) : status === 'PENDING' ? (
        <Card className="items-center">
          <Hourglass size={34} color={colors.gold} />
          <H2 className="mt-3 text-center text-lg">Under admin review</H2>
          <Caption className="mt-1 text-center text-[13px]">
            Our team is verifying your ID proof and Vedic credentials, usually within 24 hours. This screen updates automatically once you are
            approved.
          </Caption>
          {!priest.id_proof_path ? (
            <View className="mt-4 self-stretch">
              <Banner tone="warn">
                <BannerText tone="warn">No ID proof is on file yet — please upload one so we can verify you.</BannerText>
              </Banner>
              <IdProofPicker value={newProof} onChange={setNewProof} existingPath={null} />
              <Button title="Submit ID proof" className="mt-3" disabled={!newProof} loading={resubmitting} onPress={() => void resubmit()} />
            </View>
          ) : null}
        </Card>
      ) : status === 'REJECTED' ? (
        <Card>
          <View className="flex-row items-center gap-2">
            <ShieldAlert size={20} color={colors.danger} />
            <Text className="font-body-bold text-[15px] text-danger">Verification was not approved</Text>
          </View>
          <Body className="mt-2">{priest.verification_notes ?? 'Your documents could not be verified. Please upload a clearer, valid ID proof.'}</Body>
          <View className="mt-4">
            <IdProofPicker value={newProof} onChange={setNewProof} existingPath={null} />
          </View>
          <Button title="Re-submit for review" className="mt-3" disabled={!newProof} loading={resubmitting} onPress={() => void resubmit()} />
        </Card>
      ) : null}

      <Button
        title="Edit profile details"
        icon={FilePenLine}
        variant="outline"
        className="mt-4"
        onPress={() => router.push({ pathname: '/onboarding', params: { mode: 'edit' } })}
      />

      <PaymentSheet state={payment.state} onClose={payment.close} successLabel="Continue" />
    </Screen>
  );
}
