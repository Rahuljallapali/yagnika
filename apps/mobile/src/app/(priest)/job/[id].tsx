import {
  BOOKING_STATUS_META_I18N,
  contactUnlocked,
  formatINR,
  formatTimeIST,
  groupSamagri,
  localized,
  mapsLink,
  PAYMENT_STATUS_LABEL_I18N,
} from '@yagnika/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { Banknote, CalendarClock, Users, CircleCheckBig, KeyRound, Languages, MapPin, Navigation, PackageCheck, Route, ShoppingBasket, Undo2 } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Alert, Linking, View } from 'react-native';

import { PrivacyNote } from '@/components/Notices';
import { LiveShare } from '@/components/live/LiveShare';
import { ContactSupportButton } from '@/components/support/Support';
import { StatusStepper } from '@/components/StatusStepper';
import { SankalpamPanel } from '@/components/Sankalpam';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { KitOrderCard } from '@/components/samagri/OrderParts';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card, Row } from '@/components/ui/Card';
import { OtpInput } from '@/components/ui/OtpInput';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText, EmptyState, ErrorView, InlineLoader, LoadingView } from '@/components/ui/States';
import { Body, Caption, Overline } from '@/components/ui/Text';
import { useAsync } from '@/hooks/useAsync';
import { useRealtime } from '@/hooks/useRealtime';
import { formatDateL, muhuratLabelL } from '@/i18n/format';
import {
  completeBooking,
  fetchBooking,
  fetchBookingContact,
  fetchKitOrder,
  fetchSamagri,
  forPriest,
  markEnRoute,
  recordCashPayment,
  releaseBooking,
  startRitual,
} from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useSignedInUser } from '@/providers/AuthProvider';
import { languageName } from '@/i18n';
import { useI18n } from '@/providers/I18nProvider';

type Busy = 'enroute' | 'start' | 'complete' | 'cash' | 'release' | null;

/** The Pandit sees the sankalpam details once he has accepted. */
const SANKALPAM_STATUSES: string[] = ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS', 'COMPLETED'];

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, fmt, plural, locale, err } = useI18n();
  const P = t.priest;
  const { userId } = useSignedInUser();
  // The devotee's offer discount is Yagnika's business — never shown to the Pandit.
  const booking = useAsync(async () => {
    const b = await fetchBooking(id);
    return b ? forPriest(b) : null;
  }, [id]);
  const b = booking.data ?? null;
  const assignedToMe = !!b && b.priest_id === userId;
  const unlocked = assignedToMe && contactUnlocked(b.status);
  const contact = useAsync(() => fetchBookingContact(id), [id, unlocked], unlocked);
  const kit = useAsync(() => fetchKitOrder(id), [id], assignedToMe && b?.samagri_option === 'KIT');
  const checklist = useAsync(() => (b ? fetchSamagri(b.pooja_id) : Promise.resolve([])), [b?.pooja_id], assignedToMe);
  const groups = useMemo(() => groupSamagri(checklist.data ?? [], locale), [checklist.data, locale]);

  useRealtime(`job:${id}`, [{ table: 'bookings', event: 'UPDATE', filter: `id=eq.${id}` }], () => void booking.reload({ silent: true }));

  const [busy, setBusy] = useState<Busy>(null);
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [releaseLocked, setReleaseLocked] = useState(false);
  const start = b?.scheduled_start;

  // Within 24 hours of the pooja a Pandit can't drop the job in the app: support finds a replacement.
  useEffect(() => {
    if (!start) return;
    const check = () => setReleaseLocked(Date.parse(start) - Date.now() < 24 * 3600_000);
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [start]);

  const title = b?.poojas ? localized(b.poojas, 'name', locale) : t.app.pooja;
  const header = <AppHeader title={title} subtitle={b?.booking_code} fallback="/jobs" />;
  if (booking.loading)
    return (
      <Screen header={header}>
        <LoadingView />
      </Screen>
    );
  if (booking.error)
    return (
      <Screen header={header}>
        <ErrorView message={booking.error} onRetry={() => void booking.reload()} />
      </Screen>
    );
  if (!b || !assignedToMe) {
    return (
      <Screen header={header}>
        <EmptyState icon={Undo2} title={t.jobApp.noLongerTitle} body={P.notYours} action={<Button title={P.backJobs} variant="outline" onPress={() => router.replace('/jobs')} />} />
      </Screen>
    );
  }

  const due = b.total_amount - b.amount_paid;
  const commission = b.commission_amount != null;
  const direct = b.direct_balance ?? 0;
  // record_cash_payment settles total − paid, which on a commission booking is exactly the direct balance.
  const directDue = commission && direct > 0 && b.payment_status !== 'PAID';
  const isKit = b.samagri_option === 'KIT';
  const meta = BOOKING_STATUS_META_I18N[locale][b.status];

  const run = async (kind: Exclude<Busy, null>, fn: () => Promise<unknown>, done?: string) => {
    setBusy(kind);
    setActionError(null);
    setNotice(null);
    try {
      await fn();
      haptic.success();
      if (done) setNotice(done);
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
        setNotice(P.otpOk);
        booking.setData(forPriest({ ...b, ...res.booking }));
      } else {
        haptic.error();
        setOtp('');
        setOtpError(res.error === 'OTP_LOCKED' ? P.otpLocked : plural(res.attempts_left, P.otpWrong));
      }
    } catch (e) {
      haptic.error();
      setOtpError(err(e));
    } finally {
      setBusy(null);
    }
  };

  const confirmRelease = () =>
    Alert.alert(P.releaseTitle, P.releaseText, [
      { text: P.goBack, style: 'cancel' },
      {
        text: P.releaseBtn,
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
    ]);

  const confirmCash = () =>
    Alert.alert(P.cashTitle, fmt(P.cashText, { amount: formatINR(due) }), [
      { text: P.goBack, style: 'cancel' },
      { text: P.cashBtn, onPress: () => void run('cash', () => recordCashPayment(b.id), P.cashRecorded) },
    ]);

  const confirmDirect = () =>
    Alert.alert(t.commission.markTitle, fmt(t.commission.markText, { amount: formatINR(direct) }), [
      { text: P.goBack, style: 'cancel' },
      { text: t.commission.markBtn, onPress: () => void run('cash', () => recordCashPayment(b.id), t.commission.marked) },
    ]);

  const confirmComplete = () =>
    Alert.alert(P.completeTitle, P.completeText, [
      { text: t.app.notYet, style: 'cancel' },
      { text: P.completeBtn, onPress: () => void run('complete', () => completeBooking(b.id), P.completed) },
    ]);

  const c = contact.data;
  const openChat = () => router.push({ pathname: '/job/chat/[id]', params: { id: b.id } });

  return (
    <Screen header={header} refreshing={booking.refreshing} onRefresh={() => void booking.reload()}>
      {b.status === 'CANCELLED' ? (
        <Banner tone="error">
          <BannerText tone="error">
            {t.jobApp.cancelledByDevotee}
            {b.cancel_reason ? ` ${fmt(t.stepper.reason, { reason: b.cancel_reason })}` : ''}
          </BannerText>
        </Banner>
      ) : (
        <TempleArchCard style={{ marginBottom: 16 }}>
          <Overline>{t.jobApp.status}</Overline>
          <Text className="mb-3 font-heading text-lg text-sandalwood">{meta.label}</Text>
          <StatusStepper booking={b} audience="priest" />
        </TempleArchCard>
      )}

      {actionError ? (
        <Banner tone="error">
          <BannerText tone="error">{actionError}</BannerText>
        </Banner>
      ) : null}
      {notice ? (
        <Banner tone="success">
          <BannerText tone="success">{notice}</BannerText>
        </Banner>
      ) : null}

      <Card className="mb-4">
        <Overline className="mb-2">{P.devotee}</Overline>
        {unlocked ? (
          contact.loading ? (
            <InlineLoader />
          ) : c ? (
            <>
              <Text className="font-body-bold text-base text-sandalwood">{c.name || P.devoteeFallback}</Text>
              <View className="mt-2 flex-row items-start gap-2">
                <MapPin size={16} color={colors.saffron} style={{ marginTop: 2 }} />
                <Body className="flex-1 text-[14px]">
                  {[c.address_line, c.locality, c.city].filter(Boolean).join(', ')}
                  {c.pincode ? ` – ${c.pincode}` : ''}
                </Body>
              </View>
              {!c.address_line ? <Caption className="mt-1">{P.addressHidden}</Caption> : null}
              {c.lat != null && c.lng != null ? (
                <Button title={P.directions} icon={Navigation} size="sm" variant="outline" className="mt-2" onPress={() => void Linking.openURL(mapsLink(c.lat!, c.lng!))} />
              ) : null}
            </>
          ) : (
            <Caption>{contact.error ?? t.tracker.loadingContact}</Caption>
          )
        ) : (
          <Caption>
            {b.locality}, {b.city} {b.pincode}
          </Caption>
        )}
        <PrivacyNote text={t.privacy.priestNote} onOpenChat={unlocked ? openChat : undefined} />
      </Card>

      {b.status === 'ACCEPTED' ? (
        <Button title={P.startJourney} icon={Route} className="mb-4" loading={busy === 'enroute'} disabled={!!busy} onPress={() => void run('enroute', () => markEnRoute(b.id), P.journeyStarted)} />
      ) : null}

      {b.status === 'PRIEST_EN_ROUTE' ? <LiveShare bookingId={b.id} onStopped={() => void booking.reload({ silent: true })} /> : null}

      {b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE' ? (
        <Card className="mb-4">
          <View className="mb-1 flex-row items-center gap-2">
            <KeyRound size={18} color={colors.saffron} />
            <Overline>{t.jobApp.startRitual}</Overline>
          </View>
          <Caption className="mb-4 text-[13px]">{t.jobApp.otpHint}</Caption>
          <OtpInput length={4} value={otp} onChange={setOtp} error={!!otpError} />
          {otpError ? <Text className="mt-3 text-center font-body-medium text-[13px] text-danger">{otpError}</Text> : null}
          <Button title={P.startPooja} className="mt-4" disabled={otp.length !== 4 || !!busy} loading={busy === 'start'} onPress={() => void submitOtp()} />
        </Card>
      ) : null}

      {b.status === 'IN_PROGRESS' ? (
        <Button title={P.markComplete} icon={CircleCheckBig} variant="success" className="mb-4" loading={busy === 'complete'} disabled={!!busy} onPress={confirmComplete} />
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
          <View className="mt-3 flex-row items-center gap-2">
            <Users size={16} color={colors.saffronDark} />
            <Text className="flex-1 font-body-semibold text-[13px] text-saffron-dark">{fmt(P.team, { n: b.pandits_needed })}</Text>
          </View>
        ) : null}
        {b.preferred_language ? (
          <View className="mt-3 flex-row items-center gap-2">
            <Languages size={16} color={colors.goldDeep} />
            <Text className="flex-1 font-body-semibold text-[13px] text-sandalwood">{fmt(P.langPref, { lang: languageName(t, b.preferred_language) })}</Text>
          </View>
        ) : null}
        <View className="mt-3 flex-row items-center gap-2">
          {isKit ? <PackageCheck size={16} color={colors.vermilion} /> : <ShoppingBasket size={16} color={colors.goldDeep} />}
          <Text className="font-body-semibold text-[13px]" style={{ color: isKit ? colors.vermilion : colors.ink }}>
            {isKit ? t.jobApp.bringKit : P.devoteeArranges}
          </Text>
        </View>
        {b.notes ? (
          <>
            <Text className="mt-3 font-body-semibold text-xs uppercase tracking-wider text-gold-deep">{P.devoteeNotes}</Text>
            <Body className="mt-0.5 text-[14px]">“{b.notes}”</Body>
          </>
        ) : null}
      </Card>

      {assignedToMe && SANKALPAM_STATUSES.includes(b.status) ? <SankalpamPanel bookingId={b.id} refreshKey={b.updated_at} /> : null}

      {kit.data ? <KitOrderCard initialOrder={kit.data} audience="priest" /> : null}
      {!kit.data && groups.length ? (
        <Card className="mb-4">
          <Overline className="mb-2">{isKit ? P.kitToBring : P.devoteeArranging}</Overline>
          {groups.map((g) => (
            <View key={g.category} className="mb-2">
              <Text className="font-body-bold text-[11px] uppercase tracking-wider text-saffron-dark">{g.label}</Text>
              {g.items.map((i) => (
                <View key={i.id} className="flex-row justify-between border-b border-sand py-1.5">
                  <Text className="flex-1 pr-2 font-body text-[13px] text-ink">
                    {i.name}
                    {i.optional ? ` (${t.common.optional})` : ''}
                  </Text>
                  <Text className="font-body-semibold text-[13px] text-sandalwood">{i.quantity}</Text>
                </View>
              ))}
            </View>
          ))}
        </Card>
      ) : null}

      {commission ? (
        // Commission booking: the Pandit's money is what they collect directly; the devotee total
        // (which would reveal any offer discount) is never shown.
        <Card className="mb-4">
          <View className="mb-1 flex-row items-center justify-between">
            <Overline>{t.tracker.payment}</Overline>
            <Badge label={directDue ? t.commission.confirmedOnline : t.commission.received} tone="success" />
          </View>
          <Row label={P.yourDakshina} value={formatINR(b.dakshina_amount)} />
          <Row label={t.commission.commissionPaid} value={`−${formatINR(b.commission_amount ?? 0)}`} muted />
          <View className="my-1 h-px bg-line" />
          <Row label={t.commission.youCollect} value={formatINR(direct)} strong tone={directDue ? 'accent' : 'success'} />
          {b.samagri_amount > 0 ? <Row label={t.commission.kitPaid} value={formatINR(b.samagri_amount)} muted /> : null}
          {b.tip_amount > 0 ? <Row label={P.tips} value={formatINR(b.tip_amount)} tone="success" /> : null}
          {directDue && b.status !== 'CANCELLED' ? <Caption className="mt-2">{t.commission.youCollectHint}</Caption> : null}
          {directDue && (b.status === 'IN_PROGRESS' || b.status === 'COMPLETED') ? (
            <Button
              title={fmt(t.commission.markReceived, { amount: formatINR(direct) })}
              icon={Banknote}
              variant="outline"
              className="mt-3"
              loading={busy === 'cash'}
              disabled={!!busy}
              onPress={confirmDirect}
            />
          ) : directDue && (b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') ? (
            <Caption className="mt-1">{t.commission.collectLater}</Caption>
          ) : null}
        </Card>
      ) : (
        <Card className="mb-4">
          <View className="mb-1 flex-row items-center justify-between">
            <Overline>{t.tracker.payment}</Overline>
            <Badge label={PAYMENT_STATUS_LABEL_I18N[locale][b.payment_status]} tone={b.payment_status === 'PAID' ? 'success' : 'gold'} />
          </View>
          <Row label={P.yourDakshina} value={formatINR(b.dakshina_amount)} strong />
          {b.samagri_amount > 0 ? <Row label={P.kit} value={formatINR(b.samagri_amount)} /> : null}
          {b.platform_fee > 0 ? <Row label={P.platformFee} value={formatINR(b.platform_fee)} /> : null}
          <Row label={P.devoteeTotal} value={formatINR(b.total_amount)} muted />
          <Row label={P.paidSoFar} value={formatINR(b.amount_paid)} />
          {due > 0 && b.status !== 'CANCELLED' ? <Row label={P.balanceDue} value={formatINR(due)} tone="accent" /> : null}
          {b.tip_amount > 0 ? <Row label={P.tips} value={formatINR(b.tip_amount)} tone="success" /> : null}
          {due > 0 && (b.status === 'IN_PROGRESS' || b.status === 'COMPLETED') ? (
            <Button title={fmt(P.recordCash, { amount: formatINR(due) })} icon={Banknote} variant="outline" className="mt-3" loading={busy === 'cash'} disabled={!!busy} onPress={confirmCash} />
          ) : null}
          {due > 0 && b.payment_option === 'PAY_AFTER' && b.status !== 'COMPLETED' && b.status !== 'IN_PROGRESS' && b.status !== 'CANCELLED' ? (
            <Caption className="mt-2">{t.jobApp.payAfterNote}</Caption>
          ) : null}
        </Card>
      )}

      {(b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') && releaseLocked ? (
        <Banner tone="warn">
          <BannerText tone="warn">{P.releaseLocked}</BannerText>
        </Banner>
      ) : null}
      {(b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') && !releaseLocked ? (
        <Button title={P.release} icon={Undo2} variant="danger" loading={busy === 'release'} disabled={!!busy} onPress={confirmRelease} />
      ) : null}
      <ContactSupportButton bookingId={b.id} code={b.booking_code} />
    </Screen>
  );
}
