'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type FormEvent } from 'react';
import { Banknote, CalendarDays, CheckCircle2, KeyRound, MapPin, MessageSquare, Navigation, PackageCheck, Phone, Play, Undo2 } from 'lucide-react';
import {
  contactUnlocked,
  formatDateIST,
  formatINR,
  friendlyError,
  mapsLink,
  PAYMENT_STATUS_LABEL,
  telLink,
  whatsappLink,
  type BookingContact,
  type SamagriGroup,
  type StartRitualResult,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { formatPhone } from '@/lib/utils';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { useLiveBooking } from '@/components/booking/useLiveBooking';
import { StatusStepper } from '@/components/booking/StatusStepper';
import { Chat } from '@/components/booking/Chat';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { LiveDot } from '@/components/brand/Diya';

export function JobDetail({
  meId,
  initialBooking,
  samagriGroups,
  kit,
}: {
  meId: string;
  initialBooking: BookingWithPooja;
  samagriGroups: SamagriGroup[];
  /** Itemised kit (WITH_PRIEST order) the Pandit must bring, when the devotee chose one */
  kit?: React.ReactNode;
}) {
  const supabase = createClient();
  const router = useRouter();
  const { booking, setBooking, refetch, live } = useLiveBooking(initialBooking);
  const [contact, setContact] = useState<BookingContact | null>(null);
  const [contactError, setContactError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error' | 'warning'; text: string } | null>(null);
  const [otp, setOtp] = useState('');
  const [otpState, setOtpState] = useState<{ error: string; attemptsLeft: number; locked: boolean } | null>(null);
  const [confirm, setConfirm] = useState<'release' | 'complete' | 'cash' | null>(null);

  const status = booking.status;
  const mine = booking.priest_id === meId;
  const unlocked = mine && contactUnlocked(status);
  const due = booking.total_amount - booking.amount_paid;

  useEffect(() => {
    if (!unlocked) return;
    supabase.rpc('booking_contact', { p_booking_id: booking.id }).then(({ data, error }) => {
      if (error) return setContactError(friendlyError(error));
      const rows = (data ?? []) as BookingContact[];
      setContact(rows[0] ?? null);
    });
  }, [unlocked, booking.id, supabase]);

  async function run(label: string, fn: () => PromiseLike<{ error: unknown; data?: unknown }>, success: string) {
    setBusy(label);
    setNotice(null);
    const { error, data } = await fn();
    setBusy(null);
    if (error) {
      setNotice({ tone: 'error', text: friendlyError(error) });
      void refetch();
      return null;
    }
    setNotice({ tone: 'success', text: success });
    return data ?? true;
  }

  async function enRoute() {
    const data = await run('enroute', () => supabase.rpc('mark_en_route', { p_booking_id: booking.id }), 'Journey started — the devotee has been notified.');
    if (data && typeof data === 'object') setBooking((b) => ({ ...b, ...(data as object) }));
  }

  async function startRitual(e: FormEvent) {
    e.preventDefault();
    const code = otp.replace(/\D/g, '');
    if (code.length !== 4) return setOtpState({ error: 'Enter the 4-digit OTP from the devotee.', attemptsLeft: otpState?.attemptsLeft ?? 5, locked: false });
    setBusy('otp');
    setNotice(null);
    const { data, error } = await supabase.rpc('start_ritual', { p_booking_id: booking.id, p_otp: code });
    setBusy(null);
    if (error) return setNotice({ tone: 'error', text: friendlyError(error) });
    const result = data as StartRitualResult;
    if (result.ok) {
      setOtp('');
      setOtpState(null);
      setBooking((b) => ({ ...b, ...result.booking }));
      setNotice({ tone: 'success', text: 'OTP verified. The pooja has begun — शुभमस्तु!' });
      return;
    }
    if (result.error === 'OTP_LOCKED') {
      setOtpState({ error: 'Too many wrong attempts. Ask the devotee to regenerate the OTP in their app, then try again.', attemptsLeft: 0, locked: true });
    } else {
      setOtpState({
        error: `Incorrect OTP. ${result.attempts_left} attempt${result.attempts_left === 1 ? '' : 's'} left.`,
        attemptsLeft: result.attempts_left,
        locked: false,
      });
    }
    setOtp('');
  }

  async function doConfirm() {
    if (confirm === 'release') {
      const ok = await run('release', () => supabase.rpc('release_booking', { p_booking_id: booking.id }), 'Booking released.');
      setConfirm(null);
      if (ok) router.push('/priest/jobs');
    } else if (confirm === 'complete') {
      const data = await run('complete', () => supabase.rpc('complete_booking', { p_booking_id: booking.id }), 'Pooja marked complete. Dhanyavaad 🙏');
      setConfirm(null);
      if (data && typeof data === 'object') setBooking((b) => ({ ...b, ...(data as object) }));
    } else if (confirm === 'cash') {
      const data = await run('cash', () => supabase.rpc('record_cash_payment', { p_booking_id: booking.id }), 'Cash payment recorded.');
      setConfirm(null);
      if (data && typeof data === 'object') setBooking((b) => ({ ...b, ...(data as object) }));
    }
  }

  const canStart = mine && (status === 'ACCEPTED' || status === 'PRIEST_EN_ROUTE');
  const canRelease = mine && (status === 'ACCEPTED' || status === 'PRIEST_EN_ROUTE');
  const canCash = mine && (status === 'IN_PROGRESS' || status === 'COMPLETED') && due > 0;

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-4">
        <PoojaArt deity={booking.poojas?.deity ?? ''} slug={booking.poojas?.slug ?? booking.id} className="h-16 w-16 shrink-0 !rounded-2xl" />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{booking.booking_code}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{booking.poojas?.name ?? 'Pooja'}</h1>
          <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-sandalwood-soft">
            <CalendarDays className="h-4 w-4" aria-hidden /> {formatDateIST(booking.scheduled_start)} · {booking.muhurat_label}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-muted">
          <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? 'Live' : 'Connecting…'}
        </span>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}
      {!mine && (
        <Alert tone="warning" className="mt-4">
          This booking is no longer assigned to you.
        </Alert>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <section className="card-arch px-5 pt-7 pb-6" aria-label="Status">
            <StatusStepper booking={booking} audience="priest" />

            <div className="mt-6 space-y-4">
              {mine && status === 'ACCEPTED' && (
                <button type="button" className="btn-primary w-full sm:w-auto" onClick={enRoute} disabled={busy !== null}>
                  {busy === 'enroute' ? <Spinner label="Starting…" /> : (
                    <>
                      <Navigation className="h-4 w-4" aria-hidden /> Start journey
                    </>
                  )}
                </button>
              )}

              {canStart && (
                <form onSubmit={startRitual} className="surface p-4" noValidate>
                  <label htmlFor="otp" className="label flex items-center gap-2">
                    <KeyRound className="h-4 w-4 text-saffron" aria-hidden /> Arrived? Enter the devotee’s 4-digit OTP to begin
                  </label>
                  <div className="flex flex-wrap gap-3">
                    <input
                      id="otp"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={4}
                      className="input w-36 text-center font-mono text-2xl tracking-[0.5em]"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      aria-describedby={otpState ? 'otp-err' : undefined}
                      aria-invalid={!!otpState}
                    />
                    <button type="submit" className="btn-primary" disabled={busy !== null || otp.length !== 4}>
                      {busy === 'otp' ? <Spinner label="Verifying…" /> : (
                        <>
                          <Play className="h-4 w-4" aria-hidden /> Start pooja
                        </>
                      )}
                    </button>
                  </div>
                  {otpState && (
                    <p id="otp-err" className="mt-2 text-sm text-danger" role="alert">
                      {otpState.error}
                    </p>
                  )}
                </form>
              )}

              {mine && status === 'IN_PROGRESS' && (
                <button type="button" className="btn-primary w-full sm:w-auto" onClick={() => setConfirm('complete')} disabled={busy !== null}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark pooja complete
                </button>
              )}
            </div>
          </section>

          {kit}

          {samagriGroups.length > 0 && !kit && (
            <details className="card px-5 py-4" open={booking.samagri_option === 'KIT'}>
              <summary className="flex cursor-pointer items-center gap-2 font-bold text-sandalwood">
                <PackageCheck className="h-4 w-4 text-saffron" aria-hidden />
                {booking.samagri_option === 'KIT' ? 'Samagri Kit to bring' : 'Samagri the devotee is arranging'}
              </summary>
              <div className="mt-3 space-y-4">
                {samagriGroups.map((g) => (
                  <div key={g.category}>
                    <p className="text-xs font-bold tracking-widest text-saffron-dark uppercase">{g.category}</p>
                    <ul className="mt-1 divide-y divide-dashed divide-line text-sm">
                      {g.items.map((i) => (
                        <li key={i.id} className="flex justify-between gap-3 py-1.5">
                          <span>
                            {i.name}
                            {i.optional && <span className="ml-1 text-xs text-muted">(optional)</span>}
                          </span>
                          <span className="shrink-0 font-semibold">{i.quantity}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </details>
          )}

          {mine && (
            <Chat bookingId={booking.id} meId={meId} counterpartName={contact?.name ?? 'Devotee'} canSend={unlocked} lockedReason="Chat is closed for this booking." />
          )}
        </div>

        <aside className="space-y-6">
          <section className="card px-5 py-5" aria-labelledby="dev-h">
            <h2 id="dev-h" className="text-base font-bold">
              Devotee
            </h2>
            {contact ? (
              <div className="mt-2 space-y-1 text-sm">
                <p className="font-semibold text-sandalwood">{contact.name}</p>
                <p className="text-sandalwood-soft">+91 {formatPhone(contact.phone)}</p>
                <p className="flex gap-1.5 pt-1 text-sandalwood">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
                  <span>
                    {contact.address_line}, {contact.locality}, {contact.city} – {contact.pincode}
                  </span>
                </p>
                <div className="grid grid-cols-2 gap-2 pt-3">
                  <a href={telLink(contact.phone)} className="btn-primary btn-sm">
                    <Phone className="h-4 w-4" aria-hidden /> Call Client
                  </a>
                  <a
                    href={whatsappLink(contact.phone, `Namaste ${contact.name}, this is your Pandit for ${booking.poojas?.name ?? 'the pooja'} (${booking.booking_code}).`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline btn-sm"
                  >
                    <MessageSquare className="h-4 w-4" aria-hidden /> WhatsApp
                  </a>
                  {contact.lat != null && contact.lng != null && (
                    <a href={mapsLink(contact.lat, contact.lng)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm col-span-2">
                      <Navigation className="h-4 w-4" aria-hidden /> Get directions
                    </a>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-muted">
                {contactError ?? (unlocked ? 'Loading contact…' : `${booking.locality}, ${booking.city} ${booking.pincode}`)}
              </p>
            )}
          </section>

          <section className="card px-5 py-5" aria-labelledby="pay-h">
            <div className="flex items-center justify-between">
              <h2 id="pay-h" className="text-base font-bold">
                Payment
              </h2>
              <StatusBadge tone={booking.payment_status === 'PAID' ? 'done' : booking.payment_status === 'ADVANCE_PAID' ? 'active' : 'waiting'}>
                {PAYMENT_STATUS_LABEL[booking.payment_status]}
              </StatusBadge>
            </div>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-sandalwood-soft">Your Dakshina</dt>
                <dd className="font-semibold">{formatINR(booking.dakshina_amount)}</dd>
              </div>
              {booking.samagri_amount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-sandalwood-soft">Samagri Kit</dt>
                  <dd className="font-semibold">{formatINR(booking.samagri_amount)}</dd>
                </div>
              )}
              <div className="flex justify-between">
                <dt className="text-sandalwood-soft">Platform fee</dt>
                <dd className="font-semibold">{formatINR(booking.platform_fee)}</dd>
              </div>
              <div className="flex justify-between border-t border-dashed border-line pt-1.5 font-bold">
                <dt>Devotee total</dt>
                <dd className="text-vermilion">{formatINR(booking.total_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-sandalwood-soft">Paid so far</dt>
                <dd className="font-semibold">{formatINR(booking.amount_paid)}</dd>
              </div>
              {due > 0 && status !== 'CANCELLED' && (
                <div className="flex justify-between">
                  <dt className="text-sandalwood-soft">Balance due</dt>
                  <dd className="font-semibold text-saffron-dark">{formatINR(due)}</dd>
                </div>
              )}
              {booking.tip_amount > 0 && (
                <div className="flex justify-between">
                  <dt className="text-sandalwood-soft">Dakshina tips</dt>
                  <dd className="font-semibold text-success">{formatINR(booking.tip_amount)}</dd>
                </div>
              )}
            </dl>
            {canCash && (
              <button type="button" className="btn-outline mt-4 w-full" onClick={() => setConfirm('cash')} disabled={busy !== null}>
                <Banknote className="h-4 w-4" aria-hidden /> Record {formatINR(due)} received in cash
              </button>
            )}
          </section>

          {booking.notes && (
            <section className="card px-5 py-4 text-sm">
              <h2 className="text-xs font-semibold tracking-wider text-gold-deep uppercase">Devotee’s notes</h2>
              <p className="mt-1 whitespace-pre-line text-sandalwood">{booking.notes}</p>
            </section>
          )}

          {canRelease && (
            <button type="button" className="btn-danger w-full" onClick={() => setConfirm('release')} disabled={busy !== null}>
              <Undo2 className="h-4 w-4" aria-hidden /> Release this booking
            </button>
          )}
        </aside>
      </div>

      <Modal
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        size="sm"
        title={confirm === 'release' ? 'Release this booking?' : confirm === 'complete' ? 'Mark the pooja complete?' : 'Record cash payment?'}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setConfirm(null)}>
              Go back
            </button>
            <button type="button" className={confirm === 'release' ? 'btn-secondary' : 'btn-primary'} onClick={doConfirm} disabled={busy !== null}>
              {busy ? <Spinner label="Working…" /> : confirm === 'release' ? 'Release' : confirm === 'complete' ? 'Mark complete' : 'Record payment'}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">
          {confirm === 'release' &&
            'The devotee’s request goes back into matching for other Pandits and you will not see it again. Please only do this if you genuinely cannot attend.'}
          {confirm === 'complete' && 'Confirm that the ritual, purnahuti and aarti are complete. The devotee will be invited to review and offer Dakshina.'}
          {confirm === 'cash' && `Confirm you have received ${formatINR(due)} in cash from the devotee. This marks the booking fully paid.`}
        </p>
      </Modal>
    </div>
  );
}
