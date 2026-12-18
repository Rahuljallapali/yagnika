'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowRight, Ban, CalendarClock, CheckCircle2, IndianRupee, MapPin, Search, Shuffle, Star, UserMinus, UserPlus, Users, XCircle } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, istDateTime, todayIST, type AdminBookingCandidate, type AssignmentMode, type Booking, type BookingStatus } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';

type B = Pick<
  Booking,
  | 'id'
  | 'booking_code'
  | 'status'
  | 'priest_id'
  | 'requested_priest_id'
  | 'scheduled_start'
  | 'scheduled_end'
  | 'amount_paid'
  | 'dakshina_amount'
  | 'samagri_amount'
  | 'platform_fee'
  | 'discount_amount'
  | 'total_amount'
> & {
  assignment_mode: AssignmentMode;
  /** The pooja's Dakshina is a starting price — the final amount is set here */
  price_varies: boolean;
};

const NEXT_STATUSES: Partial<Record<BookingStatus, { to: BookingStatus; label: string; hint: string }[]>> = {
  ACCEPTED: [
    { to: 'PRIEST_EN_ROUTE', label: 'Pandit is on the way', hint: 'The devotee sees that the Pandit has set off.' },
    { to: 'IN_PROGRESS', label: 'Pooja has started', hint: 'Skips the arrival OTP — use when the Pandit is there but cannot start it in the app.' },
    { to: 'COMPLETED', label: 'Pooja is complete', hint: 'Marks it done; the devotee is invited to review and offer Dakshina.' },
  ],
  PRIEST_EN_ROUTE: [
    { to: 'IN_PROGRESS', label: 'Pooja has started', hint: 'Skips the arrival OTP — use when the Pandit is there but cannot start it in the app.' },
    { to: 'COMPLETED', label: 'Pooja is complete', hint: 'Marks it done; the devotee is invited to review and offer Dakshina.' },
  ],
  IN_PROGRESS: [{ to: 'COMPLETED', label: 'Pooja is complete', hint: 'Marks it done; the devotee is invited to review and offer Dakshina.' }],
};

type Dialog = 'assign' | 'unassign' | 'advance' | 'cancel' | 'dakshina' | 'move' | null;

/** IST "HH:MM" of an instant. */
const istHHMM = (iso: string) => new Date(Date.parse(iso) + 330 * 60_000).toISOString().slice(11, 16);
const nowMs = () => Date.now();

/** Admin control of one booking: assign / reassign / release / auto-match / move forward / cancel. */
export function BookingActions({ booking: b, priestName, requestedName }: { booking: B; priestName: string | null; requestedName: string | null }) {
  const router = useRouter();
  const supabase = createClient();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'info'; text: string } | null>(null);
  const [note, setNote] = useState('');

  // assign
  const [candidates, setCandidates] = useState<AdminBookingCandidate[] | null>(null);
  const [filter, setFilter] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [pick, setPick] = useState<AdminBookingCandidate | null>(null);
  const [conflict, setConflict] = useState(false);
  // unassign / advance / cancel
  const [autoMatch, setAutoMatch] = useState(true);
  const [countStrike, setCountStrike] = useState(false);
  const [target, setTarget] = useState<BookingStatus | null>(null);
  const [reason, setReason] = useState('');
  const [dakshina, setDakshina] = useState('');
  const [moveDate, setMoveDate] = useState('');
  const [moveTime, setMoveTime] = useState('');
  const canMove = (b.status === 'PENDING' || b.status === 'ACCEPTED') && Date.parse(b.scheduled_start) > nowMs();
  const canSetDakshina = b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
  const newDakshina = Number(dakshina);
  const newTotal = Number.isInteger(newDakshina) && newDakshina > 0 ? Math.max(0, newDakshina + b.samagri_amount + b.platform_fee - b.discount_amount) : null;

  const slotOpen = Date.parse(b.scheduled_end) > nowMs();
  const canAssign = (b.status === 'PENDING' || b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') && slotOpen;
  const canUnassign = (b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') && !!b.priest_id;
  const canAutoMatch = b.status === 'PENDING' && !b.priest_id && slotOpen;
  const nextOptions = b.priest_id ? (NEXT_STATUSES[b.status] ?? []) : [];
  const canCancel = b.status === 'PENDING' || b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE';

  function open(d: Exclude<Dialog, null>) {
    setError(null);
    setNote('');
    setReason('');
    setPick(null);
    setConflict(false);
    setAutoMatch(true);
    setTarget(nextOptions[0]?.to ?? null);
    setDakshina(String(b.dakshina_amount));
    setMoveDate(todayIST(new Date(b.scheduled_start)));
    setMoveTime(istHHMM(b.scheduled_start));
    setDialog(d);
    if (d === 'assign') void loadCandidates();
  }

  async function loadCandidates() {
    setCandidates(null);
    const { data, error: err } = await supabase.rpc('admin_booking_candidates', { p_booking_id: b.id });
    if (err) {
      setError(friendlyError(err));
      setCandidates([]);
      return;
    }
    setCandidates((data ?? []) as AdminBookingCandidate[]);
  }

  async function move() {
    setBusy('move');
    setError(null);
    const start = istDateTime(moveDate, moveTime);
    const { data, error: err } = await supabase.rpc('admin_reschedule_booking', { p_booking_id: b.id, p_new_start: start.toISOString(), p_note: note.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    const after = data as Booking | null;
    done(
      b.priest_id && after?.priest_id !== b.priest_id
        ? `Moved to ${formatDateTimeIST(start)}. ${priestName ?? 'The Pandit'} is busy then, so the booking is open again for other Pandits.`
        : `Moved to ${formatDateTimeIST(start)}.`,
    );
  }

  function done(text: string, tone: 'success' | 'info' = 'success') {
    setDialog(null);
    setNotice({ tone, text });
    router.refresh();
  }

  async function assign(force: boolean) {
    if (!pick) return;
    setBusy('assign');
    setError(null);
    const { error: err } = await supabase.rpc('admin_assign_priest', { p_booking_id: b.id, p_priest_id: pick.priest_id, p_force: force, p_note: note.trim() || null });
    setBusy(null);
    if (err) {
      if (err.message.includes('SCHEDULE_CONFLICT')) return setConflict(true);
      return setError(friendlyError(err));
    }
    done(`${b.booking_code} is now assigned to ${pick.full_name} (accepted on their behalf).`);
  }

  async function unassign() {
    setBusy('unassign');
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_unassign_booking', { p_booking_id: b.id, p_auto_match: autoMatch, p_note: note.trim() || null, p_count_strike: countStrike });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    const after = data as Booking | null;
    done(
      autoMatch
        ? after?.requested_priest_id
          ? `${priestName ?? 'The Pandit'} was released. Auto-match sent the booking to the next best Pandit.`
          : `${priestName ?? 'The Pandit'} was released. No other Pandit matched automatically — it is open to nearby Pandits, or assign one yourself.`
        : `${priestName ?? 'The Pandit'} was released. The booking is open again.`,
      'info',
    );
  }

  async function autoAssign() {
    setBusy('auto');
    setError(null);
    setNotice(null);
    const { data, error: err } = await supabase.rpc('admin_auto_assign', { p_booking_id: b.id });
    setBusy(null);
    if (err) return setNotice({ tone: 'info', text: friendlyError(err) });
    const after = data as Booking | null;
    done(
      after?.requested_priest_id
        ? 'Auto-match sent the booking as a direct request to the best-matched Pandit. It opens to all nearby Pandits if they don’t respond in 30 minutes.'
        : 'Auto-match found no available Pandit for this slot and area right now. Assign one manually.',
      after?.requested_priest_id ? 'success' : 'info',
    );
  }

  async function advance() {
    if (!target) return;
    setBusy('advance');
    setError(null);
    const { error: err } = await supabase.rpc('admin_advance_booking', { p_booking_id: b.id, p_status: target, p_note: note.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    done(`${b.booking_code} moved to “${nextOptions.find((o) => o.to === target)?.label ?? target}”.`);
  }

  async function saveDakshina() {
    if (newTotal === null) return setError('Enter the Dakshina in whole rupees.');
    if (newTotal < b.amount_paid) return setError(`The new total (${formatINR(newTotal)}) would be less than the ${formatINR(b.amount_paid)} already paid.`);
    setBusy('dakshina');
    setError(null);
    const { data, error: err } = await supabase.rpc('admin_set_booking_dakshina', { p_booking_id: b.id, p_dakshina: newDakshina, p_note: note.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    const after = data as Booking;
    done(`Dakshina set to ${formatINR(after.dakshina_amount)}. New total ${formatINR(after.total_amount)}; balance due ${formatINR(Math.max(0, after.total_amount - after.amount_paid))}. The devotee and Pandit see it live.`);
  }

  async function cancel() {
    setBusy('cancel');
    setError(null);
    const { error: err } = await supabase.rpc('admin_cancel_booking', { p_booking_id: b.id, p_reason: reason.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    done(b.amount_paid > 0 ? `${b.booking_code} was cancelled. A refund is now due — mark it refunded below once issued.` : `${b.booking_code} was cancelled.`, 'info');
  }

  const isGood = (c: AdminBookingCandidate) => c.within_radius && c.specialization_match && c.is_available && !c.has_conflict && !c.declined;
  const shown = useMemo(() => {
    const t = filter.trim().toLowerCase();
    const list = (candidates ?? []).filter((c) => c.priest_id !== b.priest_id);
    const matched = t ? list.filter((c) => `${c.full_name} ${c.base_city} ${c.languages.join(' ')}`.toLowerCase().includes(t)) : list;
    return showAll || t ? matched : matched.slice(0, 25);
  }, [candidates, filter, showAll, b.priest_id]);
  const totalOthers = (candidates ?? []).filter((c) => c.priest_id !== b.priest_id).length;

  return (
    <section className="card-arch px-5 pt-7 pb-6" aria-labelledby="act-h">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="act-h" className="text-lg font-bold">
            Pandit &amp; status
          </h2>
          <p className="mt-0.5 text-sm text-sandalwood-soft">
            {b.priest_id
              ? `Assigned to ${priestName ?? 'a Pandit'}.`
              : b.status === 'PENDING'
                ? requestedName
                  ? `Direct request waiting on ${requestedName}. You can assign someone yourself at any time.`
                  : b.assignment_mode === 'AUTO'
                    ? 'Open — offered to nearby Pandits. Assign one yourself or re-run auto-match.'
                    : 'Open — the devotee’s chosen Pandit has not accepted. Assign one yourself or re-run auto-match.'
                : 'No Pandit on this booking.'}
          </p>
        </div>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}
      {b.price_varies && canSetDakshina && (
        <Alert tone="warning" className="mt-4" title="Price varies for this pooja">
          {formatINR(b.dakshina_amount)} is the starting Dakshina. Once the Pandit has confirmed the rituals with the devotee, set the final Dakshina so the
          balance is settled before the pooja.
        </Alert>
      )}
      {!slotOpen && (b.status === 'PENDING' || b.status === 'ACCEPTED' || b.status === 'PRIEST_EN_ROUTE') && (
        <Alert tone="warning" className="mt-4">
          This booking’s time slot has passed, so it can no longer be assigned. Move it forward if the pooja happened, or cancel it.
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {canAssign && (
          <button type="button" className="btn-primary btn-sm" onClick={() => open('assign')}>
            {b.priest_id ? <Shuffle className="h-4 w-4" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />} {b.priest_id ? 'Reassign Pandit' : 'Assign a Pandit'}
          </button>
        )}
        {canAutoMatch && (
          <button type="button" className="btn-outline btn-sm" onClick={autoAssign} disabled={busy !== null}>
            {busy === 'auto' ? <Spinner /> : <Users className="h-4 w-4" aria-hidden />} Auto-match
          </button>
        )}
        {canUnassign && (
          <button type="button" className="btn-outline btn-sm" onClick={() => open('unassign')}>
            <UserMinus className="h-4 w-4" aria-hidden /> Release Pandit
          </button>
        )}
        {nextOptions.length > 0 && (
          <button type="button" className="btn-outline btn-sm" onClick={() => open('advance')}>
            <ArrowRight className="h-4 w-4" aria-hidden /> Move forward
          </button>
        )}
        {canMove && (
          <button type="button" className="btn-outline btn-sm" onClick={() => open('move')}>
            <CalendarClock className="h-4 w-4" aria-hidden /> Change date &amp; time
          </button>
        )}
        {canSetDakshina && (
          <button type="button" className={b.price_varies ? 'btn-secondary btn-sm' : 'btn-outline btn-sm'} onClick={() => open('dakshina')}>
            <IndianRupee className="h-4 w-4" aria-hidden /> Set final Dakshina
          </button>
        )}
        {canCancel && (
          <button type="button" className="btn-danger btn-sm" onClick={() => open('cancel')}>
            <XCircle className="h-4 w-4" aria-hidden /> Cancel booking
          </button>
        )}
        {!canAssign && !canAutoMatch && !canUnassign && nextOptions.length === 0 && !canCancel && (
          <p className="text-sm text-muted">This booking is closed — no further actions.</p>
        )}
      </div>

      {/* Assign / reassign */}
      <Modal
        open={dialog === 'assign'}
        onClose={() => setDialog(null)}
        title={b.priest_id ? `Reassign ${b.booking_code}` : `Assign a Pandit to ${b.booking_code}`}
        size="xl"
        footer={
          pick && (
            <>
              <button type="button" className="btn-ghost" onClick={() => setPick(null)}>
                Back to list
              </button>
              {conflict ? (
                <button type="button" className="btn-secondary" onClick={() => assign(true)} disabled={busy !== null}>
                  {busy === 'assign' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Assign anyway
                </button>
              ) : (
                <button type="button" className="btn-primary" onClick={() => assign(false)} disabled={busy !== null}>
                  {busy === 'assign' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} {b.priest_id ? `Reassign to ${pick.full_name}` : `Assign ${pick.full_name}`}
                </button>
              )}
            </>
          )
        }
      >
        {pick ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <PriestAvatar name={pick.full_name} url={pick.avatar_url} size={56} />
              <div>
                <p className="font-heading text-lg font-bold">{pick.full_name}</p>
                <CandidateBadges c={pick} />
              </div>
            </div>
            <Alert tone="info">
              The booking becomes <strong>Accepted</strong> for {pick.full_name} straight away
              {b.priest_id ? `, and ${priestName ?? 'the current Pandit'} is taken off it (they won’t be offered it again)` : ''}. Both sides see the change live in the app.
            </Alert>
            {conflict && (
              <Alert tone="warning" title="Schedule clash">
                {pick.full_name} already has another booking overlapping this time. Assign anyway only if you have confirmed they can make both.
              </Alert>
            )}
            <div>
              <label htmlFor="assign-note" className="label">
                Note for the activity log <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea id="assign-note" rows={2} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Confirmed by phone with the Pandit" />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        ) : (
          <div>
            <p className="text-sm text-sandalwood-soft">
              Every active Pandit, best fits first: within their service radius, performs this pooja, available, no clash, hasn’t declined it.
            </p>
            <div className="relative mt-3">
              <label htmlFor="cand-q" className="sr-only">
                Filter Pandits
              </label>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input id="cand-q" className="input pl-10" placeholder="Filter by name, city or language" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            {error && (
              <Alert tone="error" className="mt-3">
                {error}
              </Alert>
            )}
            {candidates === null ? (
              <p className="py-8 text-center text-sm text-muted">
                <Spinner label="Finding Pandits…" />
              </p>
            ) : shown.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">{totalOthers === 0 ? 'There are no other active Pandits.' : 'No Pandits match this filter.'}</p>
            ) : (
              <ul className="mt-3 divide-y divide-line rounded-2xl border border-line bg-white/80">
                {shown.map((c, i) => (
                  <li key={c.priest_id} className={cn('flex flex-wrap items-center gap-3 px-3.5 py-3', isGood(c) && 'bg-green-50/40')}>
                    <PriestAvatar name={c.full_name} url={c.avatar_url} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 font-semibold text-sandalwood">
                        {c.full_name}
                        {i === 0 && isGood(c) && !filter && <span className="badge bg-success text-white">Best match</span>}
                      </p>
                      <p className="text-xs text-muted">
                        <MapPin className="inline h-3 w-3" aria-hidden /> {c.base_city}
                        {c.distance_km != null ? ` · ${Number(c.distance_km).toFixed(1)} km away` : ' · distance unknown'} · {c.years_experience} yrs ·{' '}
                        {c.languages.join(', ')}
                      </p>
                      <CandidateBadges c={c} />
                    </div>
                    <button type="button" className={isGood(c) ? 'btn-primary btn-sm' : 'btn-outline btn-sm'} onClick={() => { setPick(c); setConflict(false); setError(null); }}>
                      {b.priest_id ? 'Reassign' : 'Assign'}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!showAll && !filter && totalOthers > shown.length && (
              <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => setShowAll(true)}>
                Show all {totalOthers} Pandits
              </button>
            )}
          </div>
        )}
      </Modal>

      {/* Release */}
      <Modal
        open={dialog === 'unassign'}
        onClose={() => setDialog(null)}
        title={`Release ${priestName ?? 'the Pandit'}?`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Keep
            </button>
            <button type="button" className="btn-secondary" onClick={unassign} disabled={busy !== null}>
              {busy === 'unassign' ? <Spinner /> : <UserMinus className="h-4 w-4" aria-hidden />} Release
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">
          The booking goes back to <strong>Requested</strong> and {priestName ?? 'this Pandit'} won’t be offered it again.
        </p>
        <label className="mt-4 flex items-start gap-2 text-sm font-semibold text-sandalwood">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-saffron" checked={autoMatch} onChange={(e) => setAutoMatch(e.target.checked)} />
          <span>
            Auto-match another Pandit now
            <span className="block text-xs font-normal text-muted">Otherwise it stays open for nearby Pandits to accept, or you can assign one.</span>
          </span>
        </label>
        <label className="mt-3 flex items-start gap-2 text-sm font-semibold text-sandalwood">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-saffron" checked={countStrike} onChange={(e) => setCountStrike(e.target.checked)} />
          <span>
            The Pandit asked to drop out — count it on his record
            <span className="block text-xs font-normal text-muted">
              Recorded as a late drop-out when the pooja is less than 24 hours away. Leave it unticked when the change is not his fault.
            </span>
          </span>
        </label>
        <label htmlFor="unassign-note" className="label mt-4">
          Note <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="unassign-note" rows={2} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>

      {/* Move forward */}
      <Modal
        open={dialog === 'advance'}
        onClose={() => setDialog(null)}
        title={`Move ${b.booking_code} forward`}
        size="md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Go back
            </button>
            <button type="button" className="btn-primary" onClick={advance} disabled={busy !== null || !target}>
              {busy === 'advance' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Confirm
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">For when the Pandit can’t update the app (e.g. no network at the venue). No OTP is needed.</p>
        <div role="radiogroup" aria-label="New status" className="mt-4 space-y-2">
          {nextOptions.map((o) => (
            <label key={o.to} className={cn('flex cursor-pointer gap-3 rounded-xl border-2 bg-white/80 p-3', target === o.to ? 'border-saffron' : 'border-line hover:border-gold')}>
              <input type="radio" name="advance-to" className="mt-1 accent-saffron" checked={target === o.to} onChange={() => setTarget(o.to)} />
              <span>
                <span className="block font-semibold text-sandalwood">{o.label}</span>
                <span className="block text-xs text-muted">{o.hint}</span>
              </span>
            </label>
          ))}
        </div>
        <label htmlFor="advance-note" className="label mt-4">
          Note <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="advance-note" rows={2} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Pandit called — pooja finished at 11:40" />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>

      {/* Change date & time */}
      <Modal
        open={dialog === 'move'}
        onClose={() => setDialog(null)}
        title={`Change date & time · ${b.booking_code}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={move} disabled={busy !== null || !moveDate || !moveTime}>
              {busy === 'move' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Move booking
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p className="text-sandalwood-soft">
            Now {formatDateTimeIST(b.scheduled_start)}. The booking keeps its length. {priestName ?? 'The Pandit'} keeps it if free at the new time; otherwise it goes back to
            finding a Pandit (not counted against him). The devotee and the Pandit are told. This does not use up the devotee’s one free change.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mv-date" className="label">
                Date
              </label>
              <input id="mv-date" type="date" className="input" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} />
            </div>
            <div>
              <label htmlFor="mv-time" className="label">
                Time (IST)
              </label>
              <input id="mv-time" type="time" step={300} className="input" value={moveTime} onChange={(e) => setMoveTime(e.target.value)} />
            </div>
          </div>
          <div>
            <label htmlFor="mv-note" className="label">
              Note <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="mv-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Devotee called, family function moved" />
          </div>
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      </Modal>

      {/* Final dakshina */}
      <Modal
        open={dialog === 'dakshina'}
        onClose={() => setDialog(null)}
        title={`Final Dakshina · ${b.booking_code}`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={saveDakshina} disabled={busy !== null || newTotal === null}>
              {busy === 'dakshina' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Save Dakshina
            </button>
          </>
        }
      >
        <div className="space-y-4 text-sm">
          <p className="text-sandalwood-soft">
            The Dakshina goes to the Pandit in full. The booking total and payment status are recalculated; the total can’t go below what the devotee has already paid.
          </p>
          <div>
            <label htmlFor="dk-amt" className="label">
              Final Dakshina (₹)
            </label>
            <input id="dk-amt" inputMode="numeric" className="input" value={dakshina} onChange={(e) => setDakshina(e.target.value.replace(/\D/g, '').slice(0, 7))} autoFocus />
          </div>
          <dl className="grid grid-cols-2 gap-2 rounded-xl bg-sand/60 p-3">
            <div>
              <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">Now</dt>
              <dd>Dakshina {formatINR(b.dakshina_amount)}</dd>
              <dd>Total {formatINR(b.total_amount)}</dd>
              <dd>Balance {formatINR(Math.max(0, b.total_amount - b.amount_paid))}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">After</dt>
              <dd>Dakshina {newTotal === null ? '—' : formatINR(newDakshina)}</dd>
              <dd className="font-semibold">Total {newTotal === null ? '—' : formatINR(newTotal)}</dd>
              <dd className={cn(newTotal !== null && newTotal < b.amount_paid && 'font-semibold text-danger')}>
                Balance {newTotal === null ? '—' : newTotal < b.amount_paid ? 'below amount paid' : formatINR(newTotal - b.amount_paid)}
              </dd>
            </div>
          </dl>
          <p className="text-xs text-muted">
            Paid so far {formatINR(b.amount_paid)}
            {b.discount_amount > 0 ? ` · offer discount ${formatINR(b.discount_amount)} stays` : ''}.
          </p>
          <div>
            <label htmlFor="dk-note" className="label">
              Note <span className="font-normal text-muted">(optional)</span>
            </label>
            <input id="dk-note" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Navagraha + Rudra homam confirmed by Pandit" />
          </div>
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      </Modal>

      {/* Cancel */}
      <Modal
        open={dialog === 'cancel'}
        onClose={() => setDialog(null)}
        title={`Cancel ${b.booking_code}?`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Keep booking
            </button>
            <button type="button" className="btn-secondary" onClick={cancel} disabled={busy !== null}>
              {busy === 'cancel' ? <Spinner /> : <Ban className="h-4 w-4" aria-hidden />} Cancel booking
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">
          The devotee and Pandit see the cancellation immediately; a with-Pandit Samagri kit is cancelled and its stock put back.
          {b.amount_paid > 0 && ' The devotee has paid, so a refund will be due — issue it, then mark it refunded on this page.'}
        </p>
        <label htmlFor="cancel-reason" className="label mt-4">
          Reason shown to the devotee
        </label>
        <textarea id="cancel-reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cancelled by Yagnika" />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </section>
  );
}

function CandidateBadges({ c }: { c: AdminBookingCandidate }) {
  const badge = (ok: boolean, yes: string, no: string, bad = false) => (
    <span className={cn('badge', ok ? 'bg-green-50 text-success ring-1 ring-success/30' : bad ? 'bg-red-50 text-danger ring-1 ring-danger/30' : 'bg-stone-100 text-muted ring-1 ring-stone-300')}>
      {ok ? yes : no}
    </span>
  );
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {badge(c.within_radius, 'Within radius', 'Outside radius')}
      {badge(c.specialization_match, 'Performs this pooja', 'Not a listed specialisation')}
      {badge(c.is_available, 'Available', 'Marked away')}
      {c.has_conflict && <span className="badge bg-red-50 text-danger ring-1 ring-danger/30">Booked around this time</span>}
      {c.declined && <span className="badge bg-amber-50 text-amber-800 ring-1 ring-marigold/40">Declined / released before</span>}
      <span className="badge bg-sand text-gold-deep">
        <Star className="h-3 w-3 fill-gold text-gold" aria-hidden />
        {c.rating_count ? `${Number(c.rating_avg).toFixed(1)} (${c.rating_count})` : 'No reviews'} · {c.completed_count} done
      </span>
    </div>
  );
}
