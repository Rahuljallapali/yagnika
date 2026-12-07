import {
  BOOKING_STATUS_META,
  contactUnlocked,
  formatDateIST,
  formatINR,
  formatTimeIST,
  friendlyError,
  mapsLink,
  PAYMENT_STATUS_LABEL,
  telLink,
  whatsappLink,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  Banknote,
  CalendarClock,
  CircleCheckBig,
  KeyRound,
  MapPin,
  MessageCircle,
  MessagesSquare,
  Navigation,
  PackageCheck,
  Phone,
  Route,
  ShoppingBasket,
  Undo2,
} from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';

import { StatusStepper } from '@/components/StatusStepper';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row } from '@/components/ui/Card';
import { OtpInput } from '@/components/ui/OtpInput';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, InlineLoader, LoadingView } from '@/components/ui/States';
import { Body, Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { completeBooking, fetchBooking, fetchBookingContact, markEnRoute, recordCashPayment, releaseBooking, startRitual } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';

type Busy = 'enroute' | 'start' | 'complete' | 'cash' | 'release' | null;

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useSignedInUser();
  const booking = useAsync(() => fetchBooking(id), [id]);
  const b = booking.data ?? null;
  const assignedToMe = !!b && b.priest_id === userId;
  const unlocked = assignedToMe && contactUnlocked(b.status);
  const contact = useAsync(() => fetchBookingContact(id), [id, unlocked], unlocked);

  useRealtime(`job:${id}`, [{ table: 'bookings', event: 'UPDATE', filter: `id=eq.${id}` }], () => void booking.reload({ silent: true }));

  const [busy, setBusy] = useState<Busy>(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const header = <AppHeader title={b?.poojas?.name ?? 'Job'} subtitle={b?.booking_code} fallback="/jobs" />;
  if (booking.loading) return <Screen header={header}><LoadingView /></Screen>;
  if (booking.error) return <Screen header={header}><ErrorView message={booking.error} onRetry={() => void booking.reload()} /></Screen>;
  if (!b || !assignedToMe) {
    return (
      <Screen header={header}>
        <EmptyState
          icon={Undo2}
          title="No longer assigned to you"
          body="This booking was released or reassigned."
          action={<Button title="Back to my jobs" variant="outline" onPress={() => router.replace('/jobs')} />}
        />
      </Screen>
    );
  }

  const due = b.total_amount - b.amount_paid;
  const kit = b.samagri_option === 'KIT';
  const meta = BOOKING_STATUS_META[b.status];

  const run = async (kind: Exclude<Busy, null>, fn: () => Promise<unknown>) => {
    setBusy(kind);
    setActionError(null);
    try {
      await fn();
      haptic.success();
      await booking.reload({ silent: true });
    } catch (e) {
      haptic.error();
      setActionError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const submitOtp = async () => {
    if (otp.length !== 4) return;
    setBusy('start');
    setOtpError(null);
    setActionError(null);
    try {
      const res = await startRitual(b.id, otp);
      if (res.ok) {
        haptic.success();
        setOtp('');
        booking.setData({ ...b, ...res.booking });
      } else {
        haptic.error();
        setOtp('');
        setOtpError(
          res.error === 'OTP_LOCKED'
            ? friendlyError('OTP_LOCKED')
            : `${friendlyError('INVALID_OTP')} ${res.attempts_left} ${res.attempts_left === 1 ? 'attempt' : 'attempts'} left.`,
        );
      }
    } catch (e) {
      haptic.error();
      setOtpError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const confirmRelease = () =>
    Alert.alert(
      'Release this booking?',
      'The devotee will be re-matched with another Pandit. Frequent releases affect your standing.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Release',
          style: 'destructive',
          onPress: async () => {
            setBusy('release');
            setActionError(null);
            try {
              await releaseBooking(b.id);
              haptic.warning();
              router.replace('/jobs');
            } catch (e) {
              setActionError(errorMessage(e));
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );

  const confirmCash = () =>
    Alert.alert('Record cash payment?', `Confirm you have received ${formatINR(due)} in cash from the devotee.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Yes, received', onPress: () => void run('cash', () => recordCashPayment(b.id)) },
    ]);

  const confirmComplete = () =>
    Alert.alert('Mark pooja complete?', 'Do this once the ritual, aarti and prasad are done.', [
      { text: 'Not yet', style: 'cancel' },
      { text: 'Complete', onPress: () => void run('complete', () => completeBooking(b.id)) },
    ]);

  const c = contact.data;

  return (
    <Screen header={header} refreshing={booking.refreshing} onRefresh={() => void booking.reload()}>
      {b.status === 'CANCELLED' ? (
        <Banner tone="error">
          <BannerText tone="error">The devotee cancelled this booking{b.cancel_reason ? `: ${b.cancel_reason}` : '.'}</BannerText>
        </Banner>
      ) : (
        <TempleArchCard style={{ marginBottom: 16 }}>
          <Overline>Status</Overline>
          <Text className="mb-3 font-heading text-lg text-sandalwood">{meta.label}</Text>
          <StatusStepper booking={b} audience="priest" />
        </TempleArchCard>
      )}

      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}

      {unlocked ? (
        <Card className="mb-4">
          <Overline className="mb-2">Devotee</Overline>
          {contact.loading ? (
            <InlineLoader />
          ) : c ? (
            <>
              <Text className="font-body-bold text-base text-sandalwood">{c.name}</Text>
              <Caption>+91 {c.phone}</Caption>
              <View className="mt-2 flex-row items-start gap-2">
                <MapPin size={16} color={colors.saffron} style={{ marginTop: 2 }} />
                <Body className="flex-1 text-[14px]">
                  {[c.address_line, c.locality, c.city, c.pincode].filter(Boolean).join(', ')}
                </Body>
              </View>
              <View className="mt-3 flex-row gap-2">
                <View className="flex-1">
                  <Button title="Call" icon={Phone} size="sm" onPress={() => void Linking.openURL(telLink(c.phone))} />
                </View>
                <View className="flex-1">
                  <Button
                    title="WhatsApp"
                    icon={MessageCircle}
                    size="sm"
                    variant="success"
                    onPress={() =>
                      void Linking.openURL(whatsappLink(c.phone, `Namaste, this is your Pandit from Yagnika for ${b.poojas?.name ?? 'the pooja'} (${b.booking_code}).`))
                    }
                  />
                </View>
              </View>
              {c.lat != null && c.lng != null ? (
                <Button
                  title="Directions"
                  icon={Navigation}
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onPress={() => void Linking.openURL(mapsLink(c.lat!, c.lng!))}
                />
              ) : null}
            </>
          ) : (
            <Caption>{contact.error ?? 'Contact unavailable.'}</Caption>
          )}
          <Button
            title="Chat with devotee"
            icon={MessagesSquare}
            size="sm"
            variant="outline"
            className="mt-2"
            onPress={() => router.push({ pathname: '/job/chat/[id]', params: { id: b.id } })}
          />
        </Card>
      ) : null}

      {b.status === 'ACCEPTED' ? (
        <Button
          title="Start journey"
          icon={Route}
          className="mb-4"
          loading={busy === 'enroute'}
          disabled={!!busy}
          onPress={() => void run('enroute', () => markEnRoute(b.id))}
        />
      ) : null}

      {b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE' ? (
        <Card className="mb-4">
          <View className="mb-1 flex-row items-center gap-2">
            <KeyRound size={18} color={colors.saffron} />
            <Overline>Start the ritual</Overline>
          </View>
          <Caption className="mb-4 text-[13px]">On arrival, ask the devotee for the 4-digit OTP shown in their app.</Caption>
          <OtpInput length={4} value={otp} onChange={setOtp} error={!!otpError} />
          {otpError ? <Text className="mt-3 text-center font-body-medium text-[13px] text-danger">{otpError}</Text> : null}
          <Button title="Verify OTP & begin" className="mt-4" disabled={otp.length !== 4 || !!busy} loading={busy === 'start'} onPress={() => void submitOtp()} />
        </Card>
      ) : null}

      {b.status === 'IN_PROGRESS' ? (
        <Button title="Mark pooja complete" icon={CircleCheckBig} variant="success" className="mb-4" loading={busy === 'complete'} disabled={!!busy} onPress={confirmComplete} />
      ) : null}

      <Card className="mb-4">
        <View className="flex-row items-center gap-2">
          <CalendarClock size={16} color={colors.saffron} />
          <Overline>Schedule</Overline>
        </View>
        <Text className="mt-1 font-body-bold text-base text-sandalwood">{formatDateIST(b.scheduled_start)}</Text>
        <Text className="font-body-semibold text-sm text-saffron-dark">
          {formatTimeIST(b.scheduled_start)} – {formatTimeIST(b.scheduled_end)}
        </Text>
        <Caption>{b.muhurat_label}</Caption>
        {!unlocked ? (
          <Caption className="mt-2">
            {b.locality}, {b.city} {b.pincode}
          </Caption>
        ) : null}
        <View className="mt-3 flex-row items-center gap-2">
          {kit ? <PackageCheck size={16} color={colors.vermilion} /> : <ShoppingBasket size={16} color={colors.goldDeep} />}
          <Text className="font-body-semibold text-[13px]" style={{ color: kit ? colors.vermilion : colors.ink }}>
            {kit ? 'Bring the full Samagri Kit' : 'Devotee arranges Samagri'}
          </Text>
        </View>
        {b.notes ? <Body className="mt-2 text-[14px]">“{b.notes}”</Body> : null}
      </Card>

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center justify-between">
          <Overline>Payment</Overline>
          <Badge label={PAYMENT_STATUS_LABEL[b.payment_status]} tone={b.payment_status === 'PAID' ? 'success' : 'gold'} />
        </View>
        <Row label="Your Dakshina" value={formatINR(b.dakshina_amount)} />
        {kit ? <Row label="Samagri Kit" value={formatINR(b.samagri_amount)} /> : null}
        {b.tip_amount ? <Row label="Dakshina tip from devotee" value={formatINR(b.tip_amount)} /> : null}
        <Row label="Booking total (incl. platform fee)" value={formatINR(b.total_amount)} muted />
        <Row label="Collected so far" value={formatINR(b.amount_paid)} />
        {due > 0 ? <Row label="Balance due from devotee" value={formatINR(due)} strong /> : null}
        {due > 0 && (b.status === 'IN_PROGRESS' || b.status === 'COMPLETED') ? (
          <Button title={`Record cash received ${formatINR(due)}`} icon={Banknote} variant="outline" className="mt-3" loading={busy === 'cash'} disabled={!!busy} onPress={confirmCash} />
        ) : null}
        {due > 0 && b.payment_option === 'PAY_AFTER' && b.status !== 'COMPLETED' && b.status !== 'IN_PROGRESS' ? (
          <Caption className="mt-2">Pay-after booking: collect the balance online (devotee app) or in cash after the ritual.</Caption>
        ) : null}
      </Card>

      {b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE' ? (
        <Button title="Release booking" icon={Undo2} variant="danger" loading={busy === 'release'} disabled={!!busy} onPress={confirmRelease} />
      ) : null}
    </Screen>
  );
}
