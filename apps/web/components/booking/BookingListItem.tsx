'use client';

import Link from 'next/link';
import { CalendarDays, ChevronRight, MapPin } from 'lucide-react';
import { BOOKING_STATUS_META_I18N, formatINR, isActiveBooking, localized, PAYMENT_STATUS_LABEL_I18N, type Booking, type Translations } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import { PoojaImage } from '@/components/media/PoojaImage';
import { StatusBadge } from '@/components/ui/Feedback';
import { LiveDot } from '@/components/brand/Diya';

/** Bookings embed `poojas(name, slug, deity, translations, image_url)` — see POOJA_REF_EMBED in lib/samagri. */
export type PoojaRef = { name: string; slug: string; deity: string; translations?: Translations | null; image_url?: string | null };
export type BookingWithPooja = Booking & { poojas: PoojaRef | null };

export function BookingListItem({ booking, href, audience = 'devotee' }: { booking: BookingWithPooja; href: string; audience?: 'devotee' | 'priest' }) {
  const { locale, t, fmt } = useI18n();
  const meta = BOOKING_STATUS_META_I18N[locale][booking.status];
  const live = isActiveBooking(booking.status) && booking.status !== 'PENDING';
  const name = booking.poojas ? localized(booking.poojas, 'name', locale) : t.history.retiredPooja;
  return (
    <li>
      <Link href={href} className="card group flex items-center gap-4 p-3 transition hover:border-saffron sm:p-4">
        <PoojaImage
          pooja={{ slug: booking.poojas?.slug ?? booking.id, deity: booking.poojas?.deity ?? '', image_url: booking.poojas?.image_url }}
          alt=""
          ratio="square"
          rounded="2xl"
          className="hidden h-16 w-16 shrink-0 sm:block"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-heading font-bold text-sandalwood group-hover:text-vermilion">{name}</span>
            <StatusBadge tone={meta.tone}>
              {live && <LiveDot className="!h-1.5 !w-1.5" tone={booking.status === 'IN_PROGRESS' ? 'saffron' : 'green'} />}
              {meta.label}
            </StatusBadge>
          </div>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-sm text-sandalwood-soft">
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden /> {formatDateTimeL(booking.scheduled_start, locale)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {booking.locality}, {booking.city}
            </span>
          </p>
          <p className="mt-0.5 text-xs text-muted">
            {booking.booking_code} ·{' '}
            {audience === 'priest'
              ? booking.direct_balance != null
                ? fmt(booking.payment_status === 'PAID' ? t.commission.collected : t.commission.youCollect, { amount: formatINR(booking.direct_balance) })
                : fmt(t.booking.dakshina, { amount: formatINR(booking.dakshina_amount + booking.samagri_amount) })
              : `${formatINR(booking.total_amount)} · ${PAYMENT_STATUS_LABEL_I18N[locale][booking.payment_status]}`}
          </p>
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted group-hover:text-saffron" aria-hidden />
      </Link>
    </li>
  );
}
