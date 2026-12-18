'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, Users, Gift, IndianRupee, KeyRound, MapPin, MessageSquare, ReceiptText, RefreshCw, ShieldCheck, Star, XCircle, LifeBuoy } from 'lucide-react';
import {
  BOOKING_STATUS_META_I18N,
  contactUnlocked,
  devoteeCanCancel,
  localized,
  formatINR,
  PAYMENT_STATUS_LABEL_I18N,
  SAMAGRI_OPTION_LABEL_I18N,
  TIP_MAX,
  TIP_MIN,
  TIP_PRESETS,
  type BookingOtp,
  type CancellationPreview,
  type PriestPublic,
  type Review,
} from '@yagnika/shared';
import { paymentSplit } from '@/lib/payment-split';
import { LiveTrackMap } from '@/components/live/LiveTrackMap';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatTimeL, muhuratLabelL } from '@/lib/i18n/format';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { useLiveBooking } from '@/components/booking/useLiveBooking';
import { StatusStepper } from '@/components/booking/StatusStepper';
import { PoojaDoneCheck } from './PoojaDoneCheck';
import { RescheduleBooking } from './RescheduleBooking';
import { SankalpamCard } from './SankalpamCard';
import { Chat } from '@/components/booking/Chat';
import { PrivacyNote } from '@/components/booking/PrivacyNote';
import { RefundStatus } from '@/components/payments/RefundStatus';
import { PriestAvatar, RatingInline } from '@/components/priest/PriestCard';
import { PriestProfileModal } from '@/components/priest/PriestProfileModal';
import { Alert, Spinner, Stars, StatusBadge } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { usePayment } from '@/components/payments/usePayment';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/useUpiStatus';
import { PoojaImage } from '@/components/media/PoojaImage';
import { LiveDot } from '@/components/brand/Diya';

export function BookingTracker({
  meId,
  initialBooking,
  initialOtp,
  initialPriest,
  initialReview,
  kit,
}: {
  meId: string;
  initialBooking: BookingWithPooja;
  initialOtp: BookingOtp | null;
  initialPriest: PriestPublic | null;
  initialReview: Review | null;
  /** The WITH_PRIEST Samagri kit card, when this booking has one */
  kit?: React.ReactNode;
}) {
  const supabase = createClient();
  const { locale, t, fmt, plural, err: errText } = useI18n();
  const tr = t.tracker;
  const { booking, refetch, live } = useLiveBooking(initialBooking);
  const [otp, setOtp] = useState<BookingOtp | null>(initialOtp);
  const [loadedPriest, setLoadedPriest] = useState<PriestPublic | null>(initialPriest);
  const [review, setReview] = useState<Review | null>(initialReview);
  const [showPriest, setShowPriest] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [regenerating, setRegenerating] = useState(false);

  const razorpay = usePayment({ onCaptured: () => void refetch(), onUpiSubmitted: () => void refetch() });
  const upiAdvance = useUpiStatus({ purpose: 'BOOKING_ADVANCE', bookingId: booking.id }, booking.updated_at);
  const upiTip = useUpiStatus({ purpose: 'DAKSHINA_TIP', bookingId: booking.id }, booking.updated_at);
  const status = booking.status;
  const meta = BOOKING_STATUS_META_I18N[locale][status];
  const poojaName = booking.poojas ? localized(booking.poojas, 'name', locale) : t.history.retiredPooja;

  // OTP stays live (regenerated from another device, or reset after failed attempts).
  useEffect(() => {
    const channel = supabase
      .channel(`otp-${booking.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_otps', filter: `booking_id=eq.${booking.id}` }, (payload) => {
        if (payload.new && 'otp' in payload.new) setOtp(payload.new as BookingOtp);
      })
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [booking.id, supabase]);

  // Assigned priest (changes on accept / release). Only show a profile that matches the booking.
  const priest = booking.priest_id && loadedPriest?.id === booking.priest_id ? loadedPriest : null;
  useEffect(() => {
    if (!booking.priest_id || loadedPriest?.id === booking.priest_id) return;
    supabase
      .from('priest_directory')
      .select('*')
      .eq('id', booking.priest_id)
      .maybeSingle()
      .then(({ data }) => {
        if (data) setLoadedPriest(data as PriestPublic);
      });
  }, [booking.priest_id, loadedPriest?.id, supabase]);

  // Chat opens once a Pandit has accepted. Phone numbers are never shared — devotee and Pandit
  // talk only through the in-app chat (only Yagnika admin sees phone numbers).
  const unlocked = contactUnlocked(status) && !!booking.priest_id;

  const regenerate = useCallback(async () => {
    setRegenerating(true);
    const { data, error } = await supabase.rpc('regenerate_booking_otp', { p_booking_id: booking.id });
    setRegenerating(false);
    if (error) return setNotice({ tone: 'error', text: errText(error) });
    setOtp({ booking_id: booking.id, otp: String(data), failed_attempts: 0 });
    setNotice({ tone: 'success', text: tr.regenerated });
  }, [booking.id, supabase, errText, tr.regenerated]);

  const split = paymentSplit(booking);
  const due = booking.total_amount - booking.amount_paid;
  const needsAdvance = booking.payment_option === 'ADVANCE' && booking.payment_status === 'UNPAID' && status === 'PENDING' && booking.advance_amount > 0;
  // Commission bookings: the balance goes to the Pandit directly — never an online "pay balance".
  const canPayBalance = !split.commission && contactUnlocked(status) && due > 0 && !needsAdvance;
  const showOtp = otp && (status === 'PENDING' || status === 'ACCEPTED' || status === 'PRIEST_EN_ROUTE');

  const chat = booking.priest_id ? (
    <div id="chat" className="scroll-mt-24">
      <Chat bookingId={booking.id} meId={meId} counterpartName={priest?.full_name ?? tr.panditji} canSend={unlocked} lockedReason={tr.chatClosed} booking={booking} />
    </div>
  ) : (
    status !== 'CANCELLED' && (
      <div className="card flex items-center gap-3 px-5 py-4 text-sm text-sandalwood-soft">
        <MessageSquare className="h-5 w-5 text-gold-deep" aria-hidden /> {tr.chatOpens}
      </div>
    )
  );

  return (
    <div className="mt-4">
      {razorpay.dialog}

      <div className="flex flex-wrap items-center gap-4">
        <PoojaImage
          pooja={{ slug: booking.poojas?.slug ?? booking.id, deity: booking.poojas?.deity ?? '', image_url: booking.poojas?.image_url }}
          alt=""
          ratio="square"
          rounded="2xl"
          eager
          className="h-16 w-16 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{booking.booking_code}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{poojaName}</h1>
          <p className="mt-0.5 flex flex-wrap gap-x-4 text-sm text-sandalwood-soft">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-4 w-4" aria-hidden /> {formatDateL(booking.scheduled_start, locale)} · {muhuratLabelL(booking.muhurat_label, locale)}
            </span>
            {booking.rescheduled_from && (
              <span className="text-xs text-muted">
                {fmt(tr.rescheduledFrom, { date: formatDateL(booking.rescheduled_from, locale), time: formatTimeL(booking.rescheduled_from) })}
              </span>
            )}
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-4 w-4" aria-hidden /> {booking.locality}, {booking.city}
            </span>
            {booking.pandits_needed > 1 && (
              <span className="inline-flex items-center gap-1">
                <Users className="h-4 w-4" aria-hidden /> {fmt(tr.team, { n: booking.pandits_needed })}
              </span>
            )}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? t.common.liveUpdates : t.common.connecting}
        </span>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <section className="card-arch px-5 pt-7 pb-6" aria-label={t.stepper.progress}>
            <StatusStepper booking={booking} />
            <PoojaDoneCheck booking={booking} onChange={() => void refetch()} />
            {needsAdvance && upiAdvance.pending && <UpiStatusNote status={upiAdvance} kind="booking" className="mt-5" />}
            {needsAdvance && !upiAdvance.pending && upiAdvance.rejected && <UpiStatusNote status={upiAdvance} kind="booking" className="mt-5" />}
            {needsAdvance && !upiAdvance.pending && (
              <Alert tone="warning" title={split.commission ? t.commission.onlinePending : tr.advancePending} className="mt-5">
                {fmt(split.commission ? t.commission.onlinePendingText : tr.advancePendingText, { amount: formatINR(booking.advance_amount) })}
                <div className="mt-3">
                  <button
                    type="button"
                    className="btn-primary btn-sm"
                    disabled={razorpay.busy}
                    onClick={() => razorpay.pay({ purpose: 'BOOKING_ADVANCE', booking_id: booking.id }, { amount: booking.advance_amount, note: booking.booking_code })}
                  >
                    <IndianRupee className="h-4 w-4" aria-hidden /> {fmt(split.commission ? t.commission.payBtn : tr.payAdvance, { amount: formatINR(booking.advance_amount) })}
                  </button>
                </div>
              </Alert>
            )}
          </section>

          {status === 'PRIEST_EN_ROUTE' && (
            <LiveTrackMap bookingId={booking.id} panditName={priest?.full_name ?? tr.panditji} avatarUrl={priest?.avatar_url ?? null} />
          )}

          {showOtp && (
            <section className="card relative overflow-hidden px-5 py-5" aria-labelledby="otp-h">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 id="otp-h" className="flex items-center gap-2 text-base font-bold">
                    <KeyRound className="h-4 w-4 text-saffron" aria-hidden /> {tr.otpTitle}
                  </h2>
                  <p className="mt-1 max-w-sm text-sm text-sandalwood-soft">{tr.otpText}</p>
                </div>
                <div className="flex items-center gap-2" aria-label={fmt(tr.otpAria, { digits: otp.otp.split('').join(' ') })}>
                  {otp.otp.split('').map((d, i) => (
                    <span key={i} className="flex h-14 w-11 items-center justify-center rounded-xl border-2 border-dashed border-gold bg-parchment font-mono text-3xl font-bold text-saffron-dark">
                      {d}
                    </span>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                {otp.failed_attempts > 0 ? (
                  <p className="text-xs text-danger">
                    {plural(otp.failed_attempts, tr.wrongAttempts)}
                    {otp.failed_attempts >= 5 ? ` ${tr.locked}` : ''}
                  </p>
                ) : (
                  <p className="inline-flex items-center gap-1 text-xs text-muted">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {tr.neverShare}
                  </p>
                )}
                <button type="button" className="btn-outline btn-sm" onClick={regenerate} disabled={regenerating}>
                  {regenerating ? <Spinner /> : <RefreshCw className="h-4 w-4" aria-hidden />} {tr.regenerate}
                </button>
              </div>
            </section>
          )}

          {status !== 'CANCELLED' && <SankalpamCard booking={booking} meId={meId} />}

          {status !== 'COMPLETED' && chat}

          {kit}

          {status === 'COMPLETED' && <UpiStatusNote status={upiTip} kind="tip" />}
          {status === 'COMPLETED' && (
            <AfterPooja
              bookingId={booking.id}
              priestName={priest?.full_name ?? tr.panditji}
              review={review}
              onReviewed={setReview}
              tipTotal={booking.tip_amount}
              onTip={(amount) => razorpay.pay({ purpose: 'DAKSHINA_TIP', booking_id: booking.id, amount }, { amount, note: `Tip ${booking.booking_code}` })}
              tipBusy={razorpay.busy}
            />
          )}

          {status === 'COMPLETED' && chat}
        </div>

        <aside className="space-y-6">
          <section className="card px-5 py-5" aria-labelledby="pandit-h">
            <h2 id="pandit-h" className="text-base font-bold">
              {tr.yourPandit}
            </h2>
            {priest ? (
              <div className="mt-3">
                <div className="flex items-center gap-3">
                  <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={52} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sandalwood">{priest.full_name}</p>
                    <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
                  </div>
                </div>
                {priest.vedic_qualification && <p className="mt-2 text-sm text-sandalwood-soft">{priest.vedic_qualification}</p>}
                <button type="button" className="mt-2 text-sm font-semibold text-saffron hover:underline" onClick={() => setShowPriest(true)}>
                  {tr.viewProfile}
                </button>
                <PrivacyNote text={t.privacy.devoteeNote} chatHref={unlocked ? '#chat' : null} />
                <PriestProfileModal priest={showPriest ? priest : null} onClose={() => setShowPriest(false)} />
              </div>
            ) : (
              <p className="mt-2 text-sm text-sandalwood-soft">
                {status === 'CANCELLED'
                  ? booking.auto_cancelled
                    ? tr.autoCancelled
                    : tr.noPandit
                  : booking.assignment_mode === 'AUTO'
                    ? tr.autoWaiting
                    : tr.manualWaiting}
              </p>
            )}
            {status === 'PENDING' && !booking.priest_id && booking.accept_by && !needsAdvance && (
              <p className="mt-2 text-xs text-muted">{fmt(tr.acceptBy, { time: `${formatDateL(booking.accept_by, locale)}, ${formatTimeL(booking.accept_by)}` })}</p>
            )}
          </section>

          <section className="card px-5 py-5" aria-labelledby="pay-h">
            <div className="flex items-center justify-between gap-2">
              <h2 id="pay-h" className="text-base font-bold">
                {tr.payment}
              </h2>
              <StatusBadge tone={booking.payment_status === 'PAID' ? 'done' : booking.payment_status === 'ADVANCE_PAID' ? 'active' : 'waiting'}>
                {split.commission && booking.payment_status === 'ADVANCE_PAID' ? t.commission.paidOnline : PAYMENT_STATUS_LABEL_I18N[locale][booking.payment_status]}
              </StatusBadge>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <Row k={t.price.dakshina} v={formatINR(booking.dakshina_amount)} />
              <Row k={t.booking.samagri} v={booking.samagri_amount ? formatINR(booking.samagri_amount) : SAMAGRI_OPTION_LABEL_I18N[locale].SELF} />
              {(booking.platform_fee > 0 || !split.commission) && <Row k={t.price.platformFee} v={formatINR(booking.platform_fee)} />}
              {booking.discount_amount > 0 && (
                <Row k={booking.coupon_code ? `${t.offers.discountLine} (${booking.coupon_code})` : t.offers.discountLine} v={`−${formatINR(booking.discount_amount)}`} tone="success" />
              )}
              <Row k={t.common.total} v={formatINR(booking.total_amount)} strong />
              {split.commission ? (
                <>
                  <Row k={split.onlinePaid ? t.commission.paidOnline : t.commission.dueOnline} v={formatINR(split.online)} />
                  {status !== 'CANCELLED' && <Row k={split.directSettled ? t.commission.toPanditSettled : t.commission.toPandit} v={formatINR(split.direct)} strong={!split.directSettled} tone={split.directSettled ? 'success' : undefined} />}
                </>
              ) : (
                <Row k={tr.paid} v={formatINR(booking.amount_paid)} />
              )}
              {booking.tip_amount > 0 && <Row k={tr.tip} v={formatINR(booking.tip_amount)} />}
              {!split.commission && status !== 'CANCELLED' && due > 0 && <Row k={tr.balanceDue} v={formatINR(due)} strong />}
            </dl>
            {split.commission && status !== 'CANCELLED' && split.direct > 0 && (
              <p className="mt-3 rounded-xl bg-sand/70 px-3 py-2 text-xs text-sandalwood-soft">
                {fmt(split.directSettled ? t.commission.settledNote : t.commission.toPanditNote, { amount: formatINR(split.direct) })}
              </p>
            )}
            {canPayBalance && (
              <button
                type="button"
                className="btn-primary mt-4 w-full"
                disabled={razorpay.busy}
                onClick={() => razorpay.pay({ purpose: 'BOOKING_BALANCE', booking_id: booking.id })}
              >
                {fmt(tr.payBalance, { amount: formatINR(due) })}
              </button>
            )}
            {status === 'CANCELLED' && booking.cancellation_fee > 0 && (
              <p className="mt-3 text-xs text-sandalwood-soft">
                {t.cancelPolicy.fee}: {formatINR(booking.cancellation_fee)}
              </p>
            )}
            {status === 'CANCELLED' && booking.amount_paid > 0 && (
              <RefundStatus
                bookingId={booking.id}
                expected={Math.max(0, booking.amount_paid - booking.cancellation_fee)}
                refreshKey={booking.updated_at}
                className="mt-3"
              />
            )}
            <Link href={`/user/bookings/${booking.id}/receipt`} className="btn-ghost btn-sm mt-3 w-full">
              <ReceiptText className="h-4 w-4" aria-hidden /> {t.history.receipt}
            </Link>
            <Link href={`/support?booking=${booking.id}`} className="btn-ghost btn-sm mt-1 w-full" data-testid="contact-support">
              <LifeBuoy className="h-4 w-4" aria-hidden /> {t.support.contactBooking}
            </Link>
          </section>

          <RescheduleBooking
            booking={booking}
            onDone={(text) => {
              setNotice({ tone: 'success', text });
              void refetch();
            }}
          />
          {devoteeCanCancel(status) && <CancelBooking bookingId={booking.id} onCancelled={refetch} />}

          {booking.notes && (
            <section className="card px-5 py-4 text-sm">
              <h2 className="text-xs font-semibold tracking-wider text-gold-deep uppercase">{tr.yourNotes}</h2>
              <p className="mt-1 whitespace-pre-line text-sandalwood">{booking.notes}</p>
            </section>
          )}
          <p className="text-center text-xs text-muted">{meta.label}</p>
        </aside>
      </div>
    </div>
  );
}

function Row({ k, v, strong, tone }: { k: string; v: string; strong?: boolean; tone?: 'success' }) {
  return (
    <div className={cn('flex justify-between gap-3', strong && 'border-t border-dashed border-line pt-1.5 font-bold', tone === 'success' && 'text-success')}>
      <dt className={tone === 'success' ? '' : strong ? 'text-sandalwood' : 'text-sandalwood-soft'}>{k}</dt>
      <dd className={tone === 'success' ? 'font-semibold' : strong ? 'text-vermilion' : 'font-semibold text-sandalwood'}>{v}</dd>
    </div>
  );
}

function CancelBooking({ bookingId, onCancelled }: { bookingId: string; onCancelled: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<CancellationPreview | null>(null);
  const { t, fmt, err: errText } = useI18n();
  const tr = t.tracker;
  const C = t.cancelPolicy;
  const REASONS = tr.reasons;

  async function openDialog() {
    setOpen(true);
    setPreview(null);
    setError(null);
    // The fee depends on the time left and the booking's stage — always ask the server.
    const { data, error: err } = await createClient().rpc('preview_cancellation', { p_booking_id: bookingId });
    if (err) return setError(errText(err));
    setPreview(data as CancellationPreview);
  }

  async function cancel() {
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('cancel_booking', { p_booking_id: bookingId, p_reason: reason.trim() || null });
    setBusy(false);
    if (err) return setError(errText(err));
    setOpen(false);
    onCancelled();
  }

  const ruleText = (p: CancellationPreview) =>
    p.rule === 'LATE'
      ? fmt(C.late, { last: p.last_minute_hours ?? '', free: p.free_cancel_hours ?? '', pct: p.late_cancel_fee_percent ?? '' })
      : p.rule === 'LAST_MINUTE'
        ? fmt(C.lastMinute, { last: p.last_minute_hours ?? '', pct: p.last_minute_fee_percent ?? '' })
        : (p.hours_before ?? 0) >= (p.free_cancel_hours ?? 0)
          ? fmt(C.freeEarly, { hours: p.free_cancel_hours ?? '' })
          : C.freeNoPandit;

  return (
    <>
      <button type="button" className="btn-danger w-full" onClick={openDialog}>
        <XCircle className="h-4 w-4" aria-hidden /> {tr.cancelBooking}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={tr.cancelTitle}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              {tr.keepBooking}
            </button>
            <button type="button" className="btn-secondary" onClick={cancel} disabled={busy || !preview?.can_cancel}>
              {busy ? <Spinner label={tr.cancelling} /> : preview && preview.fee > 0 ? fmt(C.confirmWithFee, { fee: formatINR(preview.fee) }) : tr.cancelBooking}
            </button>
          </>
        }
      >
        {preview === null && !error ? (
          <p className="py-2 text-sm text-muted">
            <Spinner label={C.loading} />
          </p>
        ) : preview?.can_cancel ? (
          <div className="mb-4 rounded-xl border border-gold/50 bg-sand/50 px-3.5 py-3 text-sm">
            <p className={cn('font-semibold', preview.fee > 0 ? 'text-saffron-dark' : 'text-success')}>{ruleText(preview)}</p>
            {preview.paid > 0 && (
              <dl className="mt-2 space-y-1">
                <Row k={C.paid} v={formatINR(preview.paid)} />
                {preview.fee > 0 && <Row k={C.fee} v={`−${formatINR(preview.fee)}`} />}
                <Row k={C.refund} v={formatINR(preview.refund)} strong />
              </dl>
            )}
            {preview.fee > 0 && <p className="mt-2 text-xs text-muted">{C.feeCap}</p>}
            {preview.refund > 0 && <p className="mt-1 text-xs text-muted">{C.refundTime}</p>}
            <p className="mt-1 text-xs text-muted">
              {C.tipsNote}{' '}
              <Link href="/refund-policy" target="_blank" className="font-semibold text-saffron hover:underline">
                {t.legal.refund}
              </Link>
            </p>
          </div>
        ) : null}
        <p className="text-sm text-sandalwood-soft">{tr.cancelWhy}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button key={r} type="button" className="chip text-xs" aria-pressed={reason === r} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
        <label htmlFor="cancel-reason" className="label mt-4">
          {tr.reason}
        </label>
        <textarea id="cancel-reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </>
  );
}

function AfterPooja({
  bookingId,
  priestName,
  review,
  onReviewed,
  tipTotal,
  onTip,
  tipBusy,
}: {
  bookingId: string;
  priestName: string;
  review: Review | null;
  onReviewed: (r: Review) => void;
  tipTotal: number;
  onTip: (amount: number) => void;
  tipBusy: boolean;
}) {
  const { t, fmt, plural, err: errText } = useI18n();
  const tr = t.tracker;
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tip, setTip] = useState<number | null>(TIP_PRESETS[1]);
  const [custom, setCustom] = useState('');

  async function submit() {
    if (rating < 1) return setError(tr.chooseRating);
    setBusy(true);
    setError(null);
    const { data, error: err } = await createClient().rpc('submit_review', { p_booking_id: bookingId, p_rating: rating, p_comment: comment.trim() || null });
    setBusy(false);
    if (err) return setError(errText(err));
    onReviewed(data as Review);
  }

  const customAmount = custom ? Math.floor(Number(custom)) : null;
  const tipAmount = customAmount ?? tip;
  const tipValid = tipAmount !== null && Number.isFinite(tipAmount) && tipAmount >= TIP_MIN && tipAmount <= TIP_MAX;

  return (
    <section id="review" className="card-arch scroll-mt-24 px-5 pt-7 pb-6" aria-labelledby="after-h">
      <h2 id="after-h" className="text-xl font-bold">
        {tr.blessings}
      </h2>

      <div className="mt-4">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-gold-deep uppercase">
          <Star className="h-4 w-4" aria-hidden /> {fmt(tr.rate, { name: priestName })}
        </h3>
        {review ? (
          <div className="mt-2 rounded-xl bg-sand/60 px-4 py-3">
            <Stars value={review.rating} size="md" />
            {review.comment && <p className="mt-1 text-sm text-sandalwood">{review.comment}</p>}
            <p className="mt-1 text-xs text-muted">{tr.thanksReview}</p>
          </div>
        ) : (
          <div className="mt-2">
            <div role="radiogroup" aria-label={tr.rating} className="flex gap-1" onMouseLeave={() => setHover(0)}>
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={plural(n, tr.stars)}
                  onMouseEnter={() => setHover(n)}
                  onClick={() => setRating(n)}
                  className="rounded-md p-0.5"
                >
                  <Star className={cn('h-8 w-8 transition', n <= (hover || rating) ? 'fill-gold text-gold' : 'text-line')} aria-hidden />
                </button>
              ))}
            </div>
            <label htmlFor="review-comment" className="label mt-3">
              {tr.experience} <span className="font-normal text-muted">{t.common.optionalParen}</span>
            </label>
            <textarea id="review-comment" rows={3} maxLength={1000} className="input" value={comment} onChange={(e) => setComment(e.target.value)} />
            {error && (
              <Alert tone="error" className="mt-2">
                {error}
              </Alert>
            )}
            <button type="button" className="btn-primary btn-sm mt-3" onClick={submit} disabled={busy}>
              {busy ? <Spinner label={tr.submitting} /> : tr.submitReview}
            </button>
          </div>
        )}
      </div>

      <div className="mt-6 border-t border-dashed border-line pt-5">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider text-gold-deep uppercase">
          <Gift className="h-4 w-4" aria-hidden /> {tr.offerDakshina}
        </h3>
        <p className="mt-1 text-sm text-sandalwood-soft">
          {fmt(tr.dakshinaText, { name: priestName })}
          {tipTotal > 0 && ` ${fmt(tr.dakshinaSoFar, { amount: formatINR(tipTotal) })}`}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {TIP_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              className="chip"
              aria-pressed={!custom && tip === preset}
              onClick={() => {
                setTip(preset);
                setCustom('');
              }}
            >
              {formatINR(preset)}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-end gap-3">
          <div className="w-40">
            <label htmlFor="tip-custom" className="label">
              {tr.customAmount}
            </label>
            <input
              id="tip-custom"
              inputMode="numeric"
              className="input"
              placeholder={`${TIP_MIN} – ${TIP_MAX}`}
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          <button type="button" className="btn-secondary" disabled={!tipValid || tipBusy} onClick={() => tipAmount && onTip(tipAmount)}>
            {tipValid && tipAmount ? fmt(tr.offer, { amount: formatINR(tipAmount) }) : tr.offerPlain}
          </button>
        </div>
        {custom && !tipValid && (
          <p className="mt-1 text-xs text-danger">
            {fmt(tr.tipRange, { min: formatINR(TIP_MIN), max: formatINR(TIP_MAX) })}
          </p>
        )}
      </div>
    </section>
  );
}
