'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarClock, Check, Clock, Sparkles } from 'lucide-react';
import {
  addDaysISO,
  customMuhurat,
  formatTimeIST,
  isHHMM,
  MAX_BOOKING_DAYS_AHEAD,
  MUHURAT_QUALITY_LABELS,
  MUHURAT_REASON_LABELS,
  muhuratSlots,
  todayIST,
  type MuhuratSlot,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatTimeL } from '@/lib/i18n/format';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { cn } from '@/lib/utils';

const DAY_MS = 24 * 3600_000;

/** The devotee changes the date and time once, more than 24 hours before the pooja. */
export function RescheduleBooking({ booking, onDone }: { booking: BookingWithPooja; onDone: (message: string) => void }) {
  const { t, fmt, locale, err: errText } = useI18n();
  const tr = t.tracker;
  const b = t.booking;
  const [open, setOpen] = useState(false);
  const [early, setEarly] = useState(false);
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const today = useMemo(() => todayIST(), []);
  const lastDate = useMemo(() => addDaysISO(today, MAX_BOOKING_DAYS_AHEAD), [today]);
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState<MuhuratSlot | null>(null);
  const [slotIsOwn, setSlotIsOwn] = useState(false);
  const [ownTime, setOwnTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duration = Math.max(30, Math.round((Date.parse(booking.scheduled_end) - Date.parse(booking.scheduled_start)) / 60000));
  const movable = booking.status === 'PENDING' || booking.status === 'ACCEPTED';

  useEffect(() => {
    const check = () => setEarly(Date.parse(booking.scheduled_start) - Date.now() > DAY_MS);
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [booking.scheduled_start]);

  const muhurat = useMemo(() => (open && place ? muhuratSlots(date, duration, place.lat, place.lng) : null), [open, place, date, duration]);
  const own = useMemo(() => (open && place && isHHMM(ownTime) ? customMuhurat(date, ownTime, duration, place.lat, place.lng).slot : null), [open, place, date, ownTime, duration]);
  const reasonText = (s: MuhuratSlot) => {
    const label = MUHURAT_REASON_LABELS[locale][s.reasonCode];
    if (s.reasonCode === 'RAHU' && muhurat) return `${label} (${formatTimeIST(muhurat.panchang.rahuKaal.start)} – ${formatTimeIST(muhurat.panchang.rahuKaal.end)})`;
    return label;
  };
  const pick = (s: MuhuratSlot | null, isOwn = false) => {
    setSlot(s);
    setSlotIsOwn(isOwn);
  };

  if (!movable || !early) return null;
  if (booking.reschedule_count >= 1) return <p className="text-center text-xs text-muted">{tr.changeUsed}</p>;

  async function openDialog() {
    setOpen(true);
    setError(null);
    pick(null);
    if (place) return;
    const { data } = await createClient().from('booking_private').select('lat, lng').eq('booking_id', booking.id).maybeSingle();
    // Without the address, the muhurat is worked out for Hyderabad (the helpers' default).
    setPlace(data && data.lat != null && data.lng != null ? { lat: Number(data.lat), lng: Number(data.lng) } : { lat: 17.385, lng: 78.4867 });
  }

  async function save() {
    if (!slot) return;
    setBusy(true);
    setError(null);
    const label = `${slot.label} · ${slotIsOwn ? 'Time chosen by devotee' : slot.quality === 'AUSPICIOUS' ? slot.reason : 'Shubha samay'}`.slice(0, 120);
    const { data, error: err } = await createClient().rpc('reschedule_booking', {
      p_booking_id: booking.id,
      p_new_start: slot.start.toISOString(),
      p_muhurat_label: label,
    });
    setBusy(false);
    if (err) return setError(errText(err));
    const after = data as { priest_id: string | null; scheduled_start: string } | null;
    const when = { date: formatDateL(slot.start.toISOString(), locale), time: formatTimeL(slot.start.toISOString()) };
    setOpen(false);
    onDone(fmt(booking.priest_id && after?.priest_id !== booking.priest_id ? tr.changedNewPandit : tr.changedKept, when));
  }

  return (
    <>
      <button type="button" className="btn-outline w-full" onClick={openDialog} data-testid="reschedule">
        <CalendarClock className="h-4 w-4" aria-hidden /> {tr.changeTime}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={tr.changeTitle}
        size="lg"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
              {t.common.cancel}
            </button>
            <button type="button" className="btn-primary" onClick={save} disabled={busy || !slot}>
              {busy ? <Spinner /> : tr.changeSave}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">{tr.changeText}</p>
        {!muhurat ? (
          <div className="py-8 text-center">
            <Spinner />
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <MonthCalendar
              value={date}
              min={today}
              max={lastDate}
              locale={locale}
              labels={{ prev: b.prevMonth, next: b.nextMonth, calendar: b.date }}
              onChange={(iso) => {
                setDate(iso);
                pick(null);
              }}
            />
            <h3 className="font-heading text-base font-bold text-sandalwood">{b.suggestedTimes}</h3>
            <div role="radiogroup" aria-label={b.slots} className="grid gap-2 sm:grid-cols-2">
              {muhurat.slots.map((s) => {
                const selected = !slotIsOwn && slot?.time === s.time;
                const tooSoon = s.quality !== 'AVOID' && !s.selectable;
                return (
                  <button
                    key={s.time}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={!s.selectable}
                    onClick={() => pick(s)}
                    className={cn(
                      'flex items-start justify-between gap-2 rounded-2xl border-2 p-3 text-left text-sm transition',
                      selected && 'border-saffron bg-orange-50',
                      !selected && s.selectable && 'border-line bg-white/80 hover:border-gold',
                      !s.selectable && 'cursor-not-allowed border-dashed border-stone-300 bg-stone-50 opacity-70',
                    )}
                  >
                    <span>
                      <span className="block font-semibold text-sandalwood">{s.label}</span>
                      <span className={cn('block text-xs', s.quality === 'AVOID' ? 'text-danger' : 'text-sandalwood-soft')}>
                        {s.quality === 'AVOID' ? fmt(b.avoid, { reason: reasonText(s) }) : tooSoon ? b.tooSoon : reasonText(s)}
                      </span>
                    </span>
                    {s.quality === 'AUSPICIOUS' && (
                      <span className="badge shrink-0 bg-linear-to-r from-gold to-saffron text-white">
                        <Sparkles className="h-3 w-3" aria-hidden /> {MUHURAT_QUALITY_LABELS[locale].AUSPICIOUS}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className={cn('rounded-2xl border-2 p-3', slotIsOwn ? 'border-saffron bg-orange-50' : 'border-line bg-white/80')}>
              <label htmlFor="move-own-time" className="flex items-center gap-2 font-semibold text-sandalwood">
                <Clock className="h-4 w-4 text-saffron" aria-hidden /> {b.ownTime}
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <input
                  id="move-own-time"
                  type="time"
                  step={300}
                  className="input w-40"
                  value={ownTime}
                  onChange={(e) => {
                    setOwnTime(e.target.value);
                    if (slotIsOwn) pick(null);
                  }}
                />
                <button type="button" className="btn-secondary btn-sm" disabled={!own || !own.selectable} onClick={() => own && pick(own, true)}>
                  {slotIsOwn ? <Check className="h-4 w-4" aria-hidden /> : null} {slotIsOwn ? b.ownTimeChosen : b.useThisTime}
                </button>
              </div>
              {own && (
                <p className={cn('mt-2 text-xs', !own.selectable || own.quality === 'AVOID' ? 'text-danger' : 'text-success')} role="status">
                  {own.label} · {!own.selectable ? b.ownTimeOutside : own.quality === 'AVOID' ? fmt(b.ownTimeWarn, { reason: reasonText(own) }) : reasonText(own)}
                </p>
              )}
            </div>
            {slot && (
              <p className="font-semibold text-sandalwood" role="status">
                {fmt(tr.changeNewTime, { date: formatDateL(slot.start.toISOString(), locale), time: formatTimeL(slot.start.toISOString()) })}
              </p>
            )}
          </div>
        )}
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </>
  );
}
