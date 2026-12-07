'use client';

import { Check, X } from 'lucide-react';
import { BOOKING_FLOW, BOOKING_STATUS_META_I18N, bookingStep, formatTimeIST, type Booking, type BookingStatus } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Diya } from '@/components/brand/Diya';


function stampFor(b: Booking, s: BookingStatus): string | null {
  const t = { PENDING: b.created_at, ACCEPTED: b.accepted_at, PRIEST_EN_ROUTE: b.en_route_at, IN_PROGRESS: b.started_at, COMPLETED: b.completed_at, CANCELLED: b.cancelled_at }[s];
  return t ? formatTimeIST(t) : null;
}

/** Booking lifecycle stepper with a lit diya marking the live stage. */
export function StatusStepper({ booking, audience = 'devotee' }: { booking: Booking; audience?: 'devotee' | 'priest' }) {
  const current = bookingStep(booking.status);
  const { locale, t, fmt } = useI18n();
  const st = t.stepper;
  const SHORT_LABEL: Record<BookingStatus, string> = {
    PENDING: st.requested,
    ACCEPTED: st.accepted,
    PRIEST_EN_ROUTE: st.onTheWay,
    IN_PROGRESS: st.inProgress,
    COMPLETED: st.completed,
    CANCELLED: st.cancelled,
  };
  const meta = BOOKING_STATUS_META_I18N[locale][booking.status];
  const cancelled = booking.status === 'CANCELLED';

  return (
    <div>
      <div className="flex items-center gap-3">
        {cancelled ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-200 text-muted">
            <X className="h-5 w-5" aria-hidden />
          </span>
        ) : (
          <Diya size={40} lit={booking.status !== 'COMPLETED'} label={booking.status === 'COMPLETED' ? undefined : t.common.live} />
        )}
        <div>
          <p className="font-heading text-lg font-bold text-sandalwood" aria-live="polite">
            {meta.label}
          </p>
          <p className="text-sm text-sandalwood-soft">{audience === 'devotee' ? meta.devoteeHint : meta.priestHint}</p>
        </div>
      </div>

      {!cancelled && (
        <ol className="mt-6 grid grid-cols-5 gap-1" aria-label={st.progress}>
          {BOOKING_FLOW.map((s, i) => {
            const done = i < current || booking.status === 'COMPLETED';
            const active = i === current && booking.status !== 'COMPLETED';
            const stamp = i <= current ? stampFor(booking, s) : null;
            return (
              <li key={s} className="relative flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
                {i > 0 && (
                  <span
                    aria-hidden
                    className={cn('absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2', i <= current ? 'bg-linear-to-r from-gold to-saffron' : 'bg-line')}
                  />
                )}
                <span
                  className={cn(
                    'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold',
                    done && 'border-success bg-success text-white',
                    active && 'diya-glow border-saffron bg-saffron text-white',
                    !done && !active && 'border-line bg-white text-muted',
                  )}
                >
                  {done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                </span>
                <span className={cn('mt-2 text-[11px] leading-tight font-semibold sm:text-xs', active ? 'text-saffron-dark' : done ? 'text-sandalwood' : 'text-muted')}>
                  {SHORT_LABEL[s]}
                </span>
                {stamp && <span className="text-[10px] text-muted">{stamp}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {cancelled && booking.cancel_reason && <p className="mt-3 rounded-xl bg-stone-100 px-3 py-2 text-sm text-muted">{fmt(st.reason, { reason: booking.cancel_reason })}</p>}
    </div>
  );
}
