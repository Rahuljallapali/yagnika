import {
  BOOKING_STATUS_META_I18N,
  contactUnlocked,
  devoteeCanCancel,
  formatINR,
  formatTimeIST,
  localized,
  PAYMENT_STATUS_LABEL_I18N,
  SAMAGRI_OPTION_LABEL_I18N,
  TIP_MAX,
  TIP_MIN,
  TIP_PRESETS,
  type BookingOtp,
  type CancellationPreview,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarClock, CircleX, Users, FileText, HandHeart, KeyRound, MapPin, RefreshCw, RotateCcw, Wallet } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';

import { PrivacyNote } from '@/components/Notices';
import { PaymentSheet } from '@/components/PaymentSheet';
import { PriestCard } from '@/components/PriestCard';
import { LiveTracking } from '@/components/live/LiveTracking';
import { ContactSupportButton } from '@/components/support/Support';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/UpiStatus';
import { RefundStatus } from '@/components/RefundStatus';
import { StatusStepper } from '@/components/StatusStepper';
import { PoojaDoneCheck } from '@/components/PoojaDoneCheck';
import { RescheduleBooking } from '@/components/RescheduleBooking';
import { SankalpamCard } from '@/components/Sankalpam';
import { Diya } from '@/components/brand/Diya';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { KitOrderCard } from '@/components/samagri/OrderParts';
import { Text } from '@/components/ui/AppText';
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
import { useReceipt } from '@/hooks/useReceipt';
import { formatDateL, formatDateTimeL, muhuratLabelL } from '@/i18n/format';
import {
  cancelBooking,
  fetchBooking,
  fetchBookingOtp,
  fetchKitOrder,
  fetchPriestPublic,
  fetchRefunds,
  fetchReviewForBooking,
  previewCancellation,
  regenerateOtp,
  submitReview,
} from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

function CancellationSummary({ preview }: { preview: CancellationPreview }) {
  const { t, fmt } = useI18n();
  const C = t.cancelApp;
  const rule =
    preview.rule === 'LAST_MINUTE'
      ? fmt(C.ruleLastMinute, { last: preview.last_minute_hours ?? 0, pct: preview.last_minute_fee_percent ?? 0 })
      : preview.rule === 'LATE'
        ? fmt(C.ruleLate, { free: preview.free_cancel_hours ?? 0, pct: preview.late_cancel_fee_percent ?? 0 })
        : preview.fee === 0 && (preview.hours_before ?? 0) >= (preview.free_cancel_hours ?? 0) && preview.rule === 'FREE'
          ? fmt(C.ruleFree, { hours: preview.free_cancel_hours ?? 0 })
          : C.rulePending;
  return (
    <View className="mb-3 rounded-2xl border border-gold/60 bg-sand px-4 py-3">
      <Text className="font-body text-[13px] leading-5 text-sandalwood">{rule}</Text>
      {preview.paid > 0 ? (
        <View className="mt-2">
          <Row label={C.paid} value={formatINR(preview.paid)} />
          <Row label={C.fee} value={preview.fee > 0 ? `−${formatINR(preview.fee)}` : formatINR(0)} tone={preview.fee > 0 ? 'danger' : undefined} />
          <View className="my-1 h-px bg-line" />
          <Row label={C.refund} value={formatINR(preview.refund)} strong />
          {preview.fee > 0 ? <Caption className="mt-1">{C.feeToPandit}</Caption> : null}
        </View>
      ) : (
        <Caption className="mt-1">{C.nothingPaid}</Caption>
      )}
    </View>
  );
}

export default function BookingTracker() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, fmt, plural, locale } = useI18n();
  const { profile } = useAuth();
  const payment = usePayment();
  const receipt = useReceipt();
  const booking = useAsync(() => fetchBooking(id), [id]);
  const b = booking.data ?? null;
  const [moved, setMoved] = useState<string | null>(null);

  const otp = useAsync<BookingOtp | null>(() => fetchBookingOtp(id), [id], !!b && ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'].includes(b.status));
  const priestId = b?.priest_id ?? b?.requested_priest_id ?? null;
  const priest = useAsync(() => (priestId ? fetchPriestPublic(priestId) : Promise.resolve(null)), [priestId], !!priestId);
  const unlocked = !!b && contactUnlocked(b.status) && !!b.priest_id;
  const review = useAsync(() => fetchReviewForBooking(id), [id, b?.status], b?.status === 'COMPLETED');
  const kit = useAsync(() => fetchKitOrder(id), [id], !!b && b.samagri_option === 'KIT');
  const refunds = useAsync(() => fetchRefunds({ bookingIds: [id] }), [id, b?.status, b?.refunded_at], b?.status === 'CANCELLED' && (b?.amount_paid ?? 0) > 0);

  // Pay-by-UPI submissions waiting for (or refused by) the Yagnika team.
  const upiAdvance = useUpiStatus({ purpose: 'BOOKING_ADVANCE', bookingId: id }, b?.payment_status);
  const upiTip = useUpiStatus({ purpose: 'DAKSHINA_TIP', bookingId: id }, b?.tip_amount);

  // Final-dakshina updates (e.g. a "₹… onwards" pooja confirmed by the Pandit) arrive by realtime.
  const lastDakshina = useRef<number | null>(null);
  const [dakshinaNote, setDakshinaNote] = useState<string | null>(null);
  useEffect(() => {
    if (!b) return;
    if (lastDakshina.current !== null && lastDakshina.current !== b.dakshina_amount) {
      setDakshinaNote(fmt(t.trackerApp.dakshinaUpdated, { amount: formatINR(b.dakshina_amount), total: formatINR(b.total_amount) }));
      haptic.success();
    }
    lastDakshina.current = b.dakshina_amount;
  }, [b, fmt, t.trackerApp.dakshinaUpdated]);

  useRealtime(`booking:${id}`, [{ table: 'bookings', event: 'UPDATE', filter: `id=eq.${id}` }], () => {
    void booking.reload({ silent: true });
  });
  useRealtime(`booking-otp:${id}`, [{ table: 'booking_otps', event: '*', filter: `booking_id=eq.${id}` }], () => {
    void otp.reload({ silent: true });
  });

  const [regenerating, setRegenerating] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelPreview, setCancelPreview] = useState<{ loading: boolean; data: CancellationPreview | null; error: string | null }>({ loading: false, data: null, error: null });
  const [cancelReason, setCancelReason] = useState(0);
  const [cancelNote, setCancelNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewing, setReviewing] = useState(false);
  const [tip, setTip] = useState<number | null>(TIP_PRESETS[1]);
  const [customTip, setCustomTip] = useState('');

  const poojaName = b?.poojas ? localized(b.poojas, 'name', locale) : t.app.pooja;
  const header = <AppHeader title={poojaName} subtitle={b ? b.booking_code : undefined} fallback="/bookings" />;
  if (booking.loading)
    return (
      <Screen header={header}>
        <LoadingView />
      </Screen>
    );
  if (booking.error || !b) {
    return (
      <Screen header={header}>
        <ErrorView message={booking.error ?? t.common.somethingWrong} onRetry={() => void booking.reload()} />
      </Screen>
    );
  }

  const meta = BOOKING_STATUS_META_I18N[locale][b.status];
  const due = b.total_amount - b.amount_paid;
  // Commission bookings: the online part confirmed it; the rest goes to the Pandit directly (never online).
  const commission = b.commission_amount != null;
  const direct = b.direct_balance ?? 0;
  const advanceUnpaid = b.payment_option === 'ADVANCE' && b.payment_status === 'UNPAID' && b.status === 'PENDING' && b.advance_amount > 0;
  const canPayBalance = !commission && ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'].includes(b.status) && due > 0;
  const showOtp = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE'].includes(b.status);
  const tipAmount = customTip ? Math.floor(Number(customTip)) : (tip ?? 0);
  const tipValid = Number.isFinite(tipAmount) && tipAmount >= TIP_MIN && tipAmount <= TIP_MAX;
  const blocked = !!profile?.is_blocked;
  const reasons = t.tracker.reasons;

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

  const openCancel = async () => {
    setCancelOpen(true);
    setCancelPreview({ loading: true, data: null, error: null });
    try {
      setCancelPreview({ loading: false, data: await previewCancellation(b.id), error: null });
    } catch (e) {
      setCancelPreview({ loading: false, data: null, error: errorMessage(e) });
    }
  };

  const doCancel = async () => {
    setCancelling(true);
    setActionError(null);
    try {
      await cancelBooking(b.id, [reasons[cancelReason], cancelNote.trim()].filter(Boolean).join(' — '));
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
    upiAdvance.reload();
    upiTip.reload();
  };

  const priestName = priest.data?.full_name ?? t.tracker.panditji;
  const openChat = () => router.push({ pathname: '/booking/chat/[id]', params: { id: b.id } });

  return (
    <Screen header={header} refreshing={booking.refreshing} onRefresh={() => void booking.reload()}>
      {b.status === 'CANCELLED' ? (
        <Card className="mb-4" style={{ borderColor: colors.danger }}>
          <View className="flex-row items-center gap-2">
            <CircleX size={20} color={colors.danger} />
            <H2 className="text-lg">{t.trackerApp.cancelledTitle}</H2>
          </View>
          {b.cancel_reason ? <Body className="mt-1">{fmt(t.stepper.reason, { reason: b.cancel_reason })}</Body> : null}
          {b.cancelled_at ? <Caption className="mt-1">{formatDateTimeL(b.cancelled_at, locale)}</Caption> : null}
          {b.cancellation_fee > 0 ? <Caption className="mt-1 text-[13px] text-sandalwood">{fmt(t.cancelApp.feeCharged, { amount: formatINR(b.cancellation_fee) })}</Caption> : null}
          {b.amount_paid > 0 ? <RefundStatus refunds={refunds.data ?? []} owed={b.amount_paid - b.cancellation_fee} /> : null}
        </Card>
      ) : (
        <TempleArchCard style={{ marginBottom: 16 }}>
          <View className="mb-3 flex-row items-center gap-2">
            {meta.tone === 'done' ? null : <Diya size={18} />}
            <View className="flex-1">
              <Overline>{t.trackerApp.liveStatus}</Overline>
              <Text className="font-heading text-lg text-sandalwood">{meta.label}</Text>
            </View>
          </View>
          <StatusStepper booking={b} />
        </TempleArchCard>
      )}
      <PoojaDoneCheck booking={b} onChange={() => void booking.reload({ silent: true })} />

      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}
      {dakshinaNote ? (
        <Banner tone="success">
          <BannerText tone="success">{dakshinaNote}</BannerText>
        </Banner>
      ) : null}

      {advanceUnpaid ? (
        <Card tone="sand" className="mb-4">
          <View className="flex-row items-center gap-2">
            <Wallet size={18} color={colors.saffronDark} />
            <Text className="font-body-bold text-[15px] text-sandalwood">{commission ? t.commission.confirmTitle : t.tracker.advancePending}</Text>
          </View>
          {upiAdvance.pending ? (
            <UpiStatusNote status={upiAdvance} kind="booking" className="mt-3" />
          ) : (
            <>
              <Caption className="mt-1 text-[13px] text-sandalwood-soft">
                {fmt(commission ? t.commission.confirmText : t.tracker.advancePendingText, { amount: formatINR(b.advance_amount) })}
              </Caption>
              {upiAdvance.rejected ? <UpiStatusNote status={upiAdvance} kind="booking" className="mt-3" /> : null}
              <Button
                title={fmt(commission ? t.commission.payNowBtn : t.tracker.payAdvance, { amount: formatINR(b.advance_amount) })}
                className="mt-3"
                loading={payment.busy}
                onPress={() => void payment.pay({ purpose: 'BOOKING_ADVANCE', bookingId: b.id })}
              />
            </>
          )}
        </Card>
      ) : null}

      {b.status === 'PRIEST_EN_ROUTE' ? <LiveTracking bookingId={b.id} /> : null}

      {showOtp ? (
        <Card className="mb-4">
          <View className="flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <KeyRound size={18} color={colors.saffron} />
              <Overline>{t.tracker.otpTitle}</Overline>
            </View>
            <Button title={t.tracker.regenerate} icon={RefreshCw} variant="ghost" size="sm" block={false} loading={regenerating} onPress={() => void regenerate()} />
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
                {t.tracker.otpText} {t.tracker.neverShare}
              </Caption>
              {otp.data.failed_attempts >= 5 ? (
                <Banner tone="error">
                  <BannerText tone="error">{t.tracker.locked}</BannerText>
                </Banner>
              ) : otp.data.failed_attempts > 0 ? (
                <Caption className="mt-1 text-center text-danger">{plural(otp.data.failed_attempts, t.tracker.wrongAttempts)}</Caption>
              ) : null}
            </>
          ) : (
            <Caption className="mt-2">{otp.error ?? '—'}</Caption>
          )}
        </Card>
      ) : null}

      <Overline className="mb-2">{b.priest_id ? t.tracker.yourPandit : b.requested_priest_id ? t.trackerApp.requestedPandit : t.trackerApp.pandit}</Overline>
      {priestId ? (
        priest.loading ? (
          <InlineLoader />
        ) : priest.data ? (
          <PriestCard priest={priest.data} />
        ) : (
          <Card className="mb-3">
            <Caption>{t.trackerApp.panditUnavailable}</Caption>
          </Card>
        )
      ) : b.status === 'PENDING' ? (
        <Card className="mb-3">
          <View className="flex-row items-center gap-3">
            <Diya size={22} />
            <Body className="flex-1">{advanceUnpaid ? t.trackerApp.matchingAfterAdvance : t.tracker.autoWaiting}</Body>
          </View>
          {!advanceUnpaid && b.accept_by ? <Caption className="mt-2">{fmt(t.tracker.acceptBy, { time: formatDateTimeL(b.accept_by, locale) })}</Caption> : null}
        </Card>
      ) : b.status !== 'CANCELLED' ? (
        <Card className="mb-3">
          <Caption>{t.tracker.noPandit}</Caption>
        </Card>
      ) : b.auto_cancelled ? (
        <Card className="mb-3">
          <Body>{t.tracker.autoCancelled}</Body>
        </Card>
      ) : null}
      {b.status === 'PENDING' && b.requested_priest_id && !b.priest_id ? (
        <Caption className="-mt-1 mb-3">
          {t.tracker.manualWaiting}
          {!advanceUnpaid && b.accept_by ? ` ${fmt(t.tracker.acceptBy, { time: formatDateTimeL(b.accept_by, locale) })}` : ''}
        </Caption>
      ) : null}

      {b.status !== 'CANCELLED' ? (
        <View className="mb-4">
          <PrivacyNote text={t.privacy.devoteeNote} onOpenChat={unlocked ? openChat : undefined} />
          {!unlocked ? <Caption className="mt-1.5">{t.tracker.chatOpens}</Caption> : null}
        </View>
      ) : null}

      <Card className="mb-4">
        <View className="flex-row items-center gap-2">
          <CalendarClock size={16} color={colors.saffron} />
          <Overline>{t.trackerApp.schedule}</Overline>
        </View>
        <Text className="mt-1 font-body-bold text-base text-sandalwood">{formatDateL(b.scheduled_start, locale)}</Text>
        <Text className="font-body-semibold text-sm text-saffron-dark">
          {formatTimeIST(b.scheduled_start)} – {formatTimeIST(b.scheduled_end)}
        </Text>
        <Caption>{muhuratLabelL(b.muhurat_label, locale)}</Caption>
        {b.pandits_needed > 1 ? (
          <View className="mt-2 flex-row items-center gap-2">
            <Users size={16} color={colors.saffron} />
            <Caption className="flex-1">{fmt(t.tracker.team, { n: b.pandits_needed })}</Caption>
          </View>
        ) : null}
        {b.rescheduled_from ? (
          <Caption>{fmt(t.tracker.rescheduledFrom, { date: formatDateL(b.rescheduled_from, locale), time: formatTimeIST(b.rescheduled_from) })}</Caption>
        ) : null}
        <View className="mt-3 flex-row items-start gap-2">
          <MapPin size={16} color={colors.saffron} style={{ marginTop: 2 }} />
          <Body className="flex-1 text-[14px]">
            {b.locality}, {b.city} {b.pincode}
          </Body>
        </View>
        <Caption className="mt-2">{SAMAGRI_OPTION_LABEL_I18N[locale][b.samagri_option]}</Caption>
        {b.notes ? <Caption className="mt-1">{`${t.tracker.yourNotes}: ${b.notes}`}</Caption> : null}
      </Card>

      {b.status !== 'CANCELLED' ? <SankalpamCard bookingId={b.id} status={b.status} /> : null}

      {kit.data ? <KitOrderCard initialOrder={kit.data} audience="devotee" /> : null}

      <Card className="mb-4">
        <View className="mb-1 flex-row items-center justify-between">
          <Overline>{t.tracker.payment}</Overline>
          <Badge
            label={PAYMENT_STATUS_LABEL_I18N[locale][b.payment_status]}
            tone={b.payment_status === 'PAID' ? 'success' : b.payment_status === 'ADVANCE_PAID' ? 'gold' : 'muted'}
          />
        </View>
        <Row label={t.price.dakshina} value={formatINR(b.dakshina_amount)} />
        <Row label={t.price.kit} value={b.samagri_amount ? formatINR(b.samagri_amount) : t.price.arrangedByYou} muted={!b.samagri_amount} />
        {b.platform_fee > 0 ? <Row label={t.price.platformFee} value={formatINR(b.platform_fee)} /> : null}
        {b.discount_amount > 0 ? (
          <Row label={b.coupon_code ? `${t.offers.discountLine} (${b.coupon_code})` : t.offers.discountLine} value={`−${formatINR(b.discount_amount)}`} tone="success" />
        ) : null}
        <View className="my-1 h-px bg-line" />
        <Row label={t.price.total} value={formatINR(b.total_amount)} strong />
        {commission ? (
          <>
            <Row
              label={b.payment_status === 'UNPAID' ? t.commission.payNow : t.commission.paidOnline}
              value={formatINR(b.advance_amount)}
              tone={b.payment_status === 'UNPAID' ? 'accent' : 'success'}
            />
            {direct > 0 && b.status !== 'CANCELLED' ? (
              <Row
                label={b.payment_status === 'PAID' ? t.commission.paidToPandit : t.commission.payPandit}
                value={formatINR(direct)}
                tone={b.payment_status === 'PAID' ? 'success' : undefined}
                strong={b.payment_status !== 'PAID'}
              />
            ) : null}
            {direct > 0 && b.status !== 'CANCELLED' ? (
              <Caption className="mt-2">
                {b.payment_status === 'PAID' ? fmt(t.commission.panditReceived, { amount: formatINR(direct) }) : fmt(t.commission.payPanditNote, { amount: formatINR(direct) })}
              </Caption>
            ) : null}
          </>
        ) : (
          <>
            <Row label={t.priest.paidSoFar} value={formatINR(b.amount_paid)} />
            {due > 0 && b.status !== 'CANCELLED' ? <Row label={t.tracker.balanceDue} value={formatINR(due)} strong /> : null}
          </>
        )}
        {b.tip_amount > 0 ? <Row label={t.tracker.tip} value={formatINR(b.tip_amount)} /> : null}
        {b.poojas?.price_varies && b.status !== 'CANCELLED' && b.status !== 'COMPLETED' ? <Caption className="mt-2">{t.trackerApp.priceVaries}</Caption> : null}
        {canPayBalance ? (
          <Button
            title={fmt(t.tracker.payBalance, { amount: formatINR(due) })}
            icon={Wallet}
            className="mt-3"
            loading={payment.busy}
            onPress={() => void payment.pay({ purpose: 'BOOKING_BALANCE', bookingId: b.id })}
          />
        ) : null}
        {b.payment_option === 'PAY_AFTER' && b.status === 'PENDING' ? <Caption className="mt-2">{t.trackerApp.payAfterNote}</Caption> : null}
        {b.amount_paid > 0 || b.status === 'COMPLETED' || b.status === 'CANCELLED' ? (
          <Button
            title={t.trackerApp.receipt}
            icon={FileText}
            variant="ghost"
            size="sm"
            className="mt-2"
            loading={receipt.busyId === b.id}
            onPress={() => void receipt.booking(b.id)}
          />
        ) : null}
      </Card>

      {b.status === 'COMPLETED' ? (
        <>
          <Card className="mb-4">
            <Overline className="mb-2">{fmt(t.tracker.rate, { name: priestName })}</Overline>
            {review.loading ? (
              <InlineLoader />
            ) : review.data ? (
              <View className="items-center">
                <StarRow value={review.data.rating} size={24} />
                {review.data.comment ? <Body className="mt-2 text-center">“{review.data.comment}”</Body> : null}
                <Caption className="mt-1">{t.tracker.thanksReview}</Caption>
              </View>
            ) : (
              <>
                <Caption className="mb-2 text-center">{t.tracker.blessings}</Caption>
                <StarInput value={rating} onChange={setRating} />
                <Field
                  containerClassName="mt-4"
                  label={t.tracker.experience}
                  placeholder={fmt(t.trackerApp.howWasIt, { name: priestName })}
                  value={comment}
                  onChangeText={setComment}
                  multiline
                  maxLength={1000}
                />
                <Button title={t.tracker.submitReview} disabled={!rating || blocked} loading={reviewing} onPress={() => void doReview()} />
              </>
            )}
          </Card>

          <Card tone="sand" className="mb-4">
            <View className="flex-row items-center gap-2">
              <HandHeart size={18} color={colors.vermilion} />
              <Overline>{t.tracker.offerDakshina}</Overline>
            </View>
            <Caption className="mb-3 mt-1 text-[13px] text-sandalwood-soft">{fmt(t.tracker.dakshinaText, { name: priestName })}</Caption>
            {b.tip_amount > 0 ? <Caption className="mb-2">{fmt(t.tracker.dakshinaSoFar, { amount: formatINR(b.tip_amount) })}</Caption> : null}
            {upiTip.pending || (upiTip.rejected && Date.now() - new Date(upiTip.rejected.verified_at ?? upiTip.rejected.created_at).getTime() < 24 * 3600e3) ? (
              <UpiStatusNote status={upiTip} kind="tip" />
            ) : null}
            {upiTip.pending ? null : (
            <>
            <View className="flex-row flex-wrap">
              {TIP_PRESETS.map((v) => (
                <Chip
                  key={v}
                  label={formatINR(v)}
                  selected={!customTip && tip === v}
                  onPress={() => {
                    setTip(v);
                    setCustomTip('');
                  }}
                />
              ))}
            </View>
            <Field
              label={t.tracker.customAmount}
              prefix="₹"
              keyboardType="number-pad"
              value={customTip}
              onChangeText={(v) => setCustomTip(v.replace(/\D/g, '').slice(0, 5))}
              error={customTip && !tipValid ? fmt(t.tracker.tipRange, { min: formatINR(TIP_MIN), max: formatINR(TIP_MAX) }) : null}
            />
            <Button
              title={tipValid ? fmt(t.tracker.offer, { amount: formatINR(tipAmount) }) : t.tracker.offerPlain}
              variant="secondary"
              disabled={!tipValid}
              loading={payment.busy}
              onPress={() => void payment.pay({ purpose: 'DAKSHINA_TIP', bookingId: b.id, amount: tipAmount })}
            />
            </>
            )}
          </Card>
        </>
      ) : null}

      {moved ? (
        <Banner tone="success">
          <BannerText tone="success">{moved}</BannerText>
        </Banner>
      ) : null}
      <RescheduleBooking
        booking={b}
        onDone={(text) => {
          setMoved(text);
          void booking.reload({ silent: true });
        }}
      />
      {devoteeCanCancel(b.status) ? <Button title={t.tracker.cancelBooking} variant="danger" icon={CircleX} onPress={() => void openCancel()} /> : null}
      <ContactSupportButton bookingId={b.id} code={b.booking_code} />
      {(b.status === 'COMPLETED' || b.status === 'CANCELLED') && b.poojas ? (
        <Button
          title={t.trackerApp.bookAgain}
          icon={RotateCcw}
          variant="outline"
          className="mt-2"
          onPress={() => router.push({ pathname: '/pooja/[slug]', params: { slug: b.poojas!.slug } })}
        />
      ) : null}

      <Sheet visible={cancelOpen} onClose={() => setCancelOpen(false)} title={t.tracker.cancelTitle}>
        {cancelPreview.loading ? (
          <View className="items-center py-4">
            <InlineLoader />
            <Caption>{t.cancelApp.checking}</Caption>
          </View>
        ) : cancelPreview.error ? (
          <Banner tone="error">
            <BannerText tone="error">{cancelPreview.error}</BannerText>
          </Banner>
        ) : cancelPreview.data && !cancelPreview.data.can_cancel ? (
          <Banner tone="warn">
            <BannerText tone="warn">{t.cancelApp.cannotCancel}</BannerText>
          </Banner>
        ) : cancelPreview.data ? (
          <CancellationSummary preview={cancelPreview.data} />
        ) : null}
        <Body className="mb-3 text-center text-sandalwood-soft">{t.tracker.cancelWhy}</Body>
        <View className="mb-2 flex-row flex-wrap">
          {reasons.map((r, i) => (
            <Chip key={r} label={r} selected={cancelReason === i} onPress={() => setCancelReason(i)} />
          ))}
        </View>
        <Field placeholder={t.trackerApp.anythingElse} value={cancelNote} onChangeText={setCancelNote} multiline maxLength={400} />
        <Button
          title={t.tracker.cancelBooking}
          variant="secondary"
          loading={cancelling}
          disabled={cancelPreview.loading || !!(cancelPreview.data && !cancelPreview.data.can_cancel)}
          onPress={() => void doCancel()}
        />
        <Button title={t.tracker.keepBooking} variant="ghost" className="mt-2" onPress={() => setCancelOpen(false)} />
      </Sheet>

      <PaymentSheet payment={payment} onClose={afterPayment} successLabel={t.common.done} />
    </Screen>
  );
}
