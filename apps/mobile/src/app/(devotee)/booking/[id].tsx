import {
  BOOKING_STATUS_META,
  contactUnlocked,
  devoteeCanCancel,
  formatDateIST,
  formatINR,
  formatTimeIST,
  PAYMENT_STATUS_LABEL,
  SAMAGRI_OPTION_LABEL,
  telLink,
  TIP_MAX,
  TIP_MIN,
  TIP_PRESETS,
  whatsappLink,
  type BookingOtp,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import {
  CalendarClock,
  CircleX,
  HandHeart,
  KeyRound,
  MapPin,
  MessageCircle,
  MessagesSquare,
  Phone,
  RefreshCw,
  Wallet,
} from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Text, View } from 'react-native';

import { PaymentSheet } from '@/components/PaymentSheet';
import { PriestCard } from '@/components/PriestCard';
import { StatusStepper } from '@/components/StatusStepper';
import { Diya } from '@/components/brand/Diya';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Chip, Row } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Sheet } from '@/components/ui/Sheet';
import { StarInput, StarRow } from '@/components/ui/Stars';
import { Banner, BannerText, ErrorView, InlineLoader, LoadingView } from '@/components/ui/States';
import { Body, Caption, H2, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { usePayment } from '@/hooks/usePayment';
import { useRealtime } from '@/hooks/useRealtime';
import {
  cancelBooking,
  fetchBooking,
  fetchBookingContact,
  fetchBookingOtp,
  fetchPriestPublic,
  fetchReviewForBooking,
  regenerateOtp,
  submitReview,
} from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

const CANCEL_REASONS = ['Change of plans', 'Booked another Pandit', 'Wrong date or time', 'Family emergency'];

export default function BookingTracker() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const payment = usePayment();
  const booking = useAsync(() => fetchBooking(id), [id]);
  const b = booking.data ?? null;

  const otp = useAsync<BookingOtp | null>(
    () => fetchBookingOtp(id),
    [id],
    !!b && ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'].includes(b.status),
  );
  const priestId = b?.priest_id ?? b?.requested_priest_id ?? null;
  const priest = useAsync(() => (priestId ? fetchPriestPublic(priestId) : Promise.resolve(null)), [priestId], !!priestId);
  const unlocked = !!b && contactUnlocked(b.status) && !!b.priest_id;
  const contact = useAsync(() => fetchBookingContact(id), [id, unlocked, b?.priest_id], unlocked);
  const review = useAsync(() => fetchReviewForBooking(id), [id, b?.status], b?.status === 'COMPLETED');

  useRealtime(`booking:${id}`, [{ table: 'bookings', event: 'UPDATE', filter: `id=eq.${id}` }], () => {
    void booking.reload({ silent: true });
  });
  useRealtime(`booking-otp:${id}`, [{ table: 'booking_otps', event: '*', filter: `booking_id=eq.${id}` }], () => {
    void otp.reload({ silent: true });
  });

  const [regenerating, setRegenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState(CANCEL_REASONS[0]);
  const [cancelNote, setCancelNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [tip, setTip] = useState<number | null>(TIP_PRESETS[1]);
  const [customTip, setCustomTip] = useState('');

  const header = <AppHeader title={b?.poojas?.name ?? 'Booking'} subtitle={b ? b.booking_code : undefined} fallback="/bookings" />;
  if (booking.loading) return <Screen header={header}><LoadingView /></Screen>;
  if (booking.error || !b) {
    return (
      <Screen header={header}>
        <ErrorView message={booking.error ?? 'Booking not found.'} onRetry={() => void booking.reload()} />
      </Screen>
    );
  }

  const meta = BOOKING_STATUS_META[b.status];
  const due = b.total_amount - b.amount_paid;
  const advanceUnpaid = b.payment_option === 'ADVANCE' && b.payment_status === 'UNPAID' && b.status === 'PENDING';
  const canPayBalance = ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'].includes(b.status) && due > 0;
  const showOtp = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'].includes(b.status);
  const tipAmount = customTip ? Math.floor(Number(customTip)) : (tip ?? 0);
  const tipValid = Number.isFinite(tipAmount) && tipAmount >= TIP_MIN && tipAmount <= TIP_MAX;

  const regenerate = async () => {
    setRegenerating(true);
    setActionError(null);
    try {
      const code = await regenerateOtp(b.id);
      otp.setData({ booking_id: b.id, otp: code, failed_attempts: 0 });
      haptic.success();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setRegenerating(false);
    }
  };

  const doCancel = async () => {
    setCancelling(true);
    setActionError(null);
    try {
      await cancelBooking(b.id, [cancelReason, cancelNote.trim()].filter(Boolean).join(' — '));
      haptic.warning();
      setCancelOpen(false);
      await booking.reload({ silent: true });
    } catch (e) {
      setActionError(errorMessage(e));
      setCancelOpen(false);
    } finally {
      setCancelling(false);
    }
  };

  const doReview = async () => {
    if (!rating) return;
    setReviewing(true);
    setActionError(null);
    try {
      const r = await submitReview(b.id, rating, comment);
      review.setData(r);
      haptic.success();
    } catch (e) {
      setActionError(errorMessage(e));
    } finally {
      setReviewing(false);
    }
  };

  const afterPayment = () => {
    payment.close();
    void booking.reload({ silent: true });
  };

  const priestName = priest.data?.full_name ?? contact.data?.name ?? 'your Pandit';

  return (
    <Screen header={header} refreshing={booking.refreshing} onRefresh={() => void booking.reload()}>
      {b.status === 'CANCELLED' ? (
        <Card className="mb-4" style={{ borderColor: colors.danger }}>
          <View className="flex-row items-center gap-2">
            <CircleX size={20} color={colors.danger} />
            <H2 className="text-lg">Booking cancelled</H2>
          </View>
          {b.cancel_reason ? <Body className="mt-1">Reason: {b.cancel_reason}</Body> : null}
          {b.cancelled_at ? <Caption className="mt-1">{formatDateIST(b.cancelled_at)} · {formatTimeIST(b.cancelled_at)}</Caption> : null}
          {b.amount_paid > 0 ? (
            <Caption className="mt-2 text-[13px] text-sandalwood">
              {formatINR(b.amount_paid)} paid on this booking will be refunded by the Yagnika team to your original payment method.
            </Caption>
          ) : null}
        </Card>
      ) : (
        <TempleArchCard style={{ marginBottom: 16 }}>
          <View className="mb-3 flex-row items-center gap-2">
            {meta.tone === 'done' ? null : <Diya size={18} />}
            <View className="flex-1">
              <Overline>Live status</Overline>
              <Text className="font-heading text-lg text-sandalwood">{meta.label}</Text>
            </View>
          </View>
          <StatusStepper booking={b} />
        </TempleArchCard>
      )}

      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}

      {advanceUnpaid ? (
        <Card tone="sand" className="mb-4">
          <View className="flex-row items-center gap-2">
            <Wallet size={18} color={colors.saffronDark} />
            <Text className="font-body-bold text-[15px] text-sandalwood">Advance pending</Text>
          </View>
          <Caption className="mt-1 text-[13px] text-sandalwood-soft">
            Pay the {formatINR(b.advance_amount)} advance to send your request to Pandits. Unpaid requests are not shown to Pandits.
          </Caption>
          <Button
            title={`Pay advance ${formatINR(b.advance_amount)}`}
            className="mt-3"
            loading={payment.busy}
            onPress={() => void payment.pay({ purpose: 'BOOKING_ADVANCE', bookingId: b.id })}
          />
        </Card>
      ) : null}

      {showOtp ? (
        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <KeyRound size={18} color={colors.saffron} />
              <Overline>Arrival OTP</Overline>
            </View>
            <Button
              title="Regenerate"
              icon={RefreshCw}
              variant="ghost"
              size="sm"
              block={false}
              loading={regenerating}
              onPress={() => void regenerate()}
            />
          </View>
          {otp.loading ? (
            <InlineLoader />
          ) : otp.data ? (
            <>
              <View className="mt-2 flex-row justify-center gap-3">
                {otp.data.otp.split('').map((d, i) => (
                  <View key={i} className="h-16 w-14 items-center justify-center rounded-xl border-2 border-gold bg-sand">
                    <Text className="font-heading text-3xl text-vermilion">{d}</Text>
                  </View>
                ))}
              </View>
              <Caption className="mt-3 text-center text-[13px]">
                Share this code only when Panditji arrives at your door. It starts the ritual.
              </Caption>
              {otp.data.failed_attempts >= 5 ? (
                <Banner tone="error">
                  <BannerText tone="error">Too many wrong attempts — tap Regenerate to issue a new code.</BannerText>
                </Banner>
              ) : otp.data.failed_attempts > 0 ? (
                <Caption className="mt-1 text-center text-danger">
                  {otp.data.failed_attempts} incorrect {otp.data.failed_attempts === 1 ? 'attempt' : 'attempts'} so far.
                </Caption>
              ) : null}
            </>
          ) : (
            <Caption className="mt-2">{otp.error ?? 'OTP unavailable.'}</Caption>
          )}
        </Card>
      ) : null}

      <Overline className="mb-2">{b.priest_id ? 'Your Pandit' : b.requested_priest_id ? 'Requested Pandit' : 'Pandit'}</Overline>
      {priestId ? (
        priest.loading ? (
          <InlineLoader />
        ) : priest.data ? (
          <PriestCard priest={priest.data} />
        ) : (
          <Card className="mb-3">
            <Caption>Pandit details are unavailable right now.</Caption>
          </Card>
        )
      ) : b.status === 'PENDING' ? (
        <Card className="mb-3">
          <View className="flex-row items-center gap-3">
            <Diya size={22} />
            <Body className="flex-1">
              {advanceUnpaid ? 'Once the advance is paid we will match a verified Pandit near you.' : 'Matching a verified Pandit near you. You will be notified here the moment one accepts.'}
            </Body>
          </View>
        </Card>
      ) : null}
      {b.status === 'PENDING' && b.requested_priest_id && !b.priest_id ? (
        <Caption className="-mt-1 mb-3">
          Waiting for {priestName} to accept. If there is no response in 30 minutes, nearby Pandits can accept instead.
        </Caption>
      ) : null}

      {unlocked ? (
        <Card className="mb-4">
          {contact.loading ? (
            <InlineLoader />
          ) : contact.data ? (
            <>
              <Text className="font-body-bold text-[15px] text-sandalwood">{contact.data.name}</Text>
              <Caption>+91 {contact.data.phone}</Caption>
              <View className="mt-3 flex-row gap-2">
                <View className="flex-1">
                  <Button title="Call" icon={Phone} size="sm" onPress={() => void Linking.openURL(telLink(contact.data!.phone))} />
                </View>
                <View className="flex-1">
                  <Button
                    title="WhatsApp"
                    icon={MessageCircle}
                    size="sm"
                    variant="success"
                    onPress={() =>
                      void Linking.openURL(
                        whatsappLink(contact.data!.phone, `Namaste Panditji, this is regarding my ${b.poojas?.name ?? 'pooja'} booking ${b.booking_code} on Yagnika.`),
                      )
                    }
                  />
                </View>
              </View>
            </>
          ) : (
            <Caption>{contact.error ?? 'Contact details unavailable.'}</Caption>
          )}
          <Button
            title="Open chat"
            icon={MessagesSquare}
            variant="outline"
            size="sm"
            className="mt-2"
            onPress={() => router.push({ pathname: '/booking/chat/[id]', params: { id: b.id } })}
          />
        </Card>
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
        <View className="mt-3 flex-row items-start gap-2">
          <MapPin size={16} color={colors.saffron} style={{ marginTop: 2 }} />
          <Body className="flex-1 text-[14px]">
            {b.locality}, {b.city} {b.pincode}
          </Body>
        </View>
        <Caption className="mt-2">{SAMAGRI_OPTION_LABEL[b.samagri_option]}</Caption>
        {b.notes ? <Caption className="mt-1">Notes: {b.notes}</Caption> : null}
      </Card>

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center justify-between">
          <Overline>Payment</Overline>
          <Badge label={PAYMENT_STATUS_LABEL[b.payment_status]} tone={b.payment_status === 'PAID' ? 'success' : b.payment_status === 'ADVANCE_PAID' ? 'gold' : 'muted'} />
        </View>
        <Row label="Pandit Dakshina" value={formatINR(b.dakshina_amount)} />
        <Row label="Samagri Kit" value={b.samagri_amount ? formatINR(b.samagri_amount) : '—'} muted={!b.samagri_amount} />
        <Row label="Platform fee" value={formatINR(b.platform_fee)} />
        <Row label="Total" value={formatINR(b.total_amount)} strong />
        <Row label="Paid so far" value={formatINR(b.amount_paid)} />
        {due > 0 ? <Row label="Balance due" value={formatINR(due)} strong /> : null}
        {b.tip_amount > 0 ? <Row label="Dakshina offered (tip)" value={formatINR(b.tip_amount)} /> : null}
        {canPayBalance ? (
          <Button
            title={`Pay balance ${formatINR(due)} online`}
            icon={Wallet}
            className="mt-3"
            loading={payment.busy}
            onPress={() => void payment.pay({ purpose: 'BOOKING_BALANCE', bookingId: b.id })}
          />
        ) : null}
        {b.payment_option === 'PAY_AFTER' && b.status === 'PENDING' ? (
          <Caption className="mt-2">You chose to pay after the pooja — online here or in cash to the Pandit.</Caption>
        ) : null}
      </Card>

      {b.status === 'COMPLETED' ? (
        <>
          <Card className="mb-4">
            <Overline className="mb-2">Rate your Pandit</Overline>
            {review.loading ? (
              <InlineLoader />
            ) : review.data ? (
              <View className="items-center">
                <StarRow value={review.data.rating} size={24} />
                {review.data.comment ? <Body className="mt-2 text-center">“{review.data.comment}”</Body> : null}
                <Caption className="mt-1">Thank you for your review.</Caption>
              </View>
            ) : (
              <>
                <StarInput value={rating} onChange={setRating} />
                <Field
                  containerClassName="mt-4"
                  placeholder={`How was the ritual with ${priestName}?`}
                  value={comment}
                  onChangeText={setComment}
                  multiline
                  maxLength={1000}
                />
                <Button title="Submit review" disabled={!rating} loading={reviewing} onPress={() => void doReview()} />
              </>
            )}
          </Card>

          <Card tone="sand" className="mb-4">
            <View className="flex-row items-center gap-2">
              <HandHeart size={18} color={colors.vermilion} />
              <Overline>Offer Dakshina</Overline>
            </View>
            <Caption className="mb-3 mt-1 text-[13px] text-sandalwood-soft">
              A heartfelt digital Dakshina goes entirely to {priestName}.
            </Caption>
            <View className="flex-row flex-wrap">
              {TIP_PRESETS.map((t) => (
                <Chip
                  key={t}
                  label={formatINR(t)}
                  selected={!customTip && tip === t}
                  onPress={() => {
                    setTip(t);
                    setCustomTip('');
                  }}
                />
              ))}
            </View>
            <Field
              label="Or enter an amount"
              prefix="₹"
              keyboardType="number-pad"
              value={customTip}
              onChangeText={(t) => setCustomTip(t.replace(/\D/g, '').slice(0, 5))}
              error={customTip && !tipValid ? `Enter between ${formatINR(TIP_MIN)} and ${formatINR(TIP_MAX)}.` : null}
            />
            <Button
              title={tipValid ? `Offer ${formatINR(tipAmount)}` : 'Offer Dakshina'}
              variant="secondary"
              disabled={!tipValid}
              loading={payment.busy}
              onPress={() => void payment.pay({ purpose: 'DAKSHINA_TIP', bookingId: b.id, amount: tipAmount })}
            />
          </Card>
        </>
      ) : null}

      {devoteeCanCancel(b.status) ? (
        <Button title="Cancel booking" variant="danger" icon={CircleX} onPress={() => setCancelOpen(true)} />
      ) : null}

      <Sheet visible={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this booking?">
        <Body className="mb-3 text-center text-sandalwood-soft">Please tell us why — it helps our Pandits plan better.</Body>
        <View className="mb-2 flex-row flex-wrap">
          {CANCEL_REASONS.map((r) => (
            <Chip key={r} label={r} selected={cancelReason === r} onPress={() => setCancelReason(r)} />
          ))}
        </View>
        <Field placeholder="Anything else (optional)" value={cancelNote} onChangeText={setCancelNote} multiline maxLength={400} />
        {b.amount_paid > 0 ? (
          <Caption className="mb-3 text-center">{formatINR(b.amount_paid)} already paid will be refunded by the Yagnika team.</Caption>
        ) : null}
        <Button title="Yes, cancel booking" variant="secondary" loading={cancelling} onPress={() => void doCancel()} />
        <Button title="Keep booking" variant="ghost" className="mt-2" onPress={() => setCancelOpen(false)} />
      </Sheet>

      <PaymentSheet state={payment.state} onClose={afterPayment} successLabel="Done" />
    </Screen>
  );
}
