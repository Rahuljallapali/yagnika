import Link from 'next/link';
import { CalendarDays, ChevronRight, MapPin } from 'lucide-react';
import { BOOKING_STATUS_META, formatDateTimeIST, formatINR, isActiveBooking, PAYMENT_STATUS_LABEL, type Booking } from '@yagnika/shared';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { StatusBadge } from '@/components/ui/Feedback';
import { LiveDot } from '@/components/brand/Diya';

export type BookingWithPooja = Booking & { poojas: { name: string; slug: string; deity: string } | null };

export function BookingListItem({ booking, href, audience = 'devotee' }: { booking: BookingWithPooja; href: string; audience?: 'devotee' | 'priest' }) {
  const meta = BOOKING_STATUS_META[booking.status];
  const live = isActiveBooking(booking.status) && booking.status !== 'PENDING';
  return (
    <li>
      <Link href={href} className="card group flex items-center gap-4 p-3 transition hover:border-saffron sm:p-4">
        <PoojaArt deity={booking.poojas?.deity ?? ''} slug={booking.poojas?.slug ?? booking.id} className="hidden h-16 w-16 shrink-0 !rounded-2xl sm:block" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-heading font-bold text-sandalwood group-hover:text-vermilion">{booking.poojas?.name ?? 'Pooja'}</span>
            <StatusBadge tone={meta.tone}>
              {live && <LiveDot className="!h-1.5 !w-1.5" tone={booking.status === 'IN_PROGRESS' ? 'saffron' : 'green'} />}
              {meta.label}
            </StatusBadge>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-sandalwood-soft">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {formatDateTimeIST(booking.scheduled_start)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {booking.locality}, {booking.city}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {booking.booking_code} · {audience === 'priest' ? `Dakshina ${formatINR(booking.dakshina_amount + booking.samagri_amount)}` : `${formatINR(booking.total_amount)} · ${PAYMENT_STATUS_LABEL[booking.payment_status]}`}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted group-hover:text-saffron" aria-hidden />
      </Link>
    </li>
  );
}
