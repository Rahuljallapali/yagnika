import type { Metadata } from 'next';
import Link from 'next/link';
import { LiveTrackMap } from '@/components/live/LiveTrackMap';
import { notFound } from 'next/navigation';
import { Ban, ChevronLeft, ExternalLink, MapPin, Navigation, Phone, Star } from 'lucide-react';
import {
  BOOKING_STATUS_META,
  formatDateTimeIST,
  formatINR,
  mapsLink,
  PANCHANG_NAMES,
  PAYMENT_PURPOSE_LABEL,
  PAYMENT_STATUS_LABEL,
  SAMAGRI_OPTION_LABEL,
  VERIFICATION_LABEL,
  type AdminAuditEntry,
  type Booking,
  type BookingSankalpam,
  type Message,
  type Payment,
  type Review,
} from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { ORDER_ITEMS_EMBED } from '@/lib/samagri';
import { cn, formatPhone } from '@/lib/utils';
import { StatusBadge, Stars } from '@/components/ui/Feedback';
import { PoojaImage } from '@/components/media/PoojaImage';
import { PriestAvatar } from '@/components/priest/PriestCard';
import { LiveBookingsRefresher } from '@/components/booking/LiveBookingsRefresher';
import { OrderItemsTable, OrderStatusBadge, OrderTotals, type OrderWithItems } from '@/components/samagri/OrderParts';
import { RefundPanel } from '../../_ui/RefundPanel';
import { BookingActions } from './BookingActions';
import { NoShowPanel, type NoShowIssue } from './NoShowPanel';
import { ChatTranscript } from './ChatTranscript';
import { auditSummary } from '../../activity/audit';

export const metadata: Metadata = { title: 'Booking' };

type Detail = Booking & {
  poojas: { id: string; name: string; slug: string; deity: string; image_url: string | null; duration_minutes: number; duration_max_minutes: number | null; price_varies: boolean } | null;
  devotee: { id: string; full_name: string | null; email: string | null; phone: string | null; is_blocked: boolean; blocked_reason: string | null } | null;
  priest: {
    id: string;
    full_name: string;
    phone: string;
    base_city: string;
    rating_avg: number;
    rating_count: number;
    completed_count: number;
    verification_status: keyof typeof VERIFICATION_LABEL;
    profiles: { avatar_url: string | null; email: string | null } | null;
  } | null;
  requested: { id: string; full_name: string } | null;
};
type Private = { contact_name: string; contact_phone: string; address_line: string; lat: number; lng: number };
type AuditRow = AdminAuditEntry & { admin: { full_name: string | null; email: string | null } | null };

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export default async function AdminBookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await requireRole(['ADMIN'], `/admin/bookings/${id}`);
  if (!isUuid(id)) notFound();

  const { data, error } = await supabase
    .from('bookings')
    .select(
      '*, poojas(id, name, slug, deity, image_url, duration_minutes, duration_max_minutes, price_varies), devotee:profiles!bookings_user_id_fkey(id, full_name, email, phone, is_blocked, blocked_reason), priest:priests!bookings_priest_id_fkey(id, full_name, phone, base_city, rating_avg, rating_count, completed_count, verification_status, profiles!priests_id_fkey(avatar_url, email)), requested:priests!bookings_requested_priest_id_fkey(id, full_name)',
    )
    .eq('id', id)
    .maybeSingle();
  if (error) throw new Error(`Could not load the booking: ${error.message}`);
  if (!data) notFound();
  const b = data as unknown as Detail;

  const [{ data: priv }, { data: payments }, { data: kit }, { data: messages }, { data: review }, { data: audit }] = await Promise.all([
    supabase.from('booking_private').select('contact_name, contact_phone, address_line, lat, lng').eq('booking_id', id).maybeSingle(),
    supabase.from('payments').select('*').eq('booking_id', id).order('created_at', { ascending: true }),
    supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}`).eq('booking_id', id).eq('fulfilment', 'WITH_PRIEST').maybeSingle(),
    supabase.from('messages').select('*').eq('booking_id', id).order('created_at', { ascending: true }).limit(1000),
    supabase.from('reviews').select('*').eq('booking_id', id).maybeSingle(),
    supabase
      .from('admin_audit_log')
      .select('*, admin:profiles!admin_audit_log_admin_id_fkey(full_name, email)')
      .eq('entity', 'booking')
      .eq('entity_id', id)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);
  const p = priv as Private | null;
  const { data: issueRow } = await supabase.from('booking_issues').select('id, status, note, arrived, resolution, created_at, resolved_at').eq('booking_id', id).maybeSingle();
  const issue = issueRow as NoShowIssue | null;
  const { data: skRow } = await supabase.from('booking_sankalpam').select('*').eq('booking_id', id).maybeSingle();
  const sankalpam = skRow as BookingSankalpam | null;
  const msgs = (messages ?? []) as Message[];
  const pays = (payments ?? []) as Payment[];
  const auditRows = (audit ?? []) as AuditRow[];

  // Names for chat senders (a booking may have changed Pandit) and for Pandits mentioned in the history.
  const personIds = new Set<string>(msgs.map((m) => m.sender_id));
  for (const a of auditRows) for (const k of ['priest_id', 'previous_priest_id', 'requested_priest_id']) if (typeof a.details?.[k] === 'string') personIds.add(a.details[k] as string);
  const { data: people } = personIds.size
    ? await supabase.from('profiles').select('id, full_name, email, role').in('id', [...personIds])
    : { data: [] as { id: string; full_name: string | null; email: string | null; role: string | null }[] };
  const names: Record<string, string> = {};
  for (const x of (people ?? []) as { id: string; full_name: string | null; email: string | null }[]) names[x.id] = x.full_name ?? x.email ?? 'Unknown';

  const meta = BOOKING_STATUS_META[b.status];
  const due = b.total_amount - b.amount_paid;
  const refundDue = b.status === 'CANCELLED' && b.amount_paid > 0 && !b.refunded_at;
  const timeline = (
    [
      ['Requested', b.created_at],
      ['Accepted', b.accepted_at],
      ['On the way', b.en_route_at],
      ['Started', b.started_at],
      ['Completed', b.completed_at],
      ['Cancelled', b.cancelled_at],
      ['Refunded', b.refunded_at],
    ] as const
  ).filter(([, v]) => v);

  return (
    <div>
      <LiveBookingsRefresher filter={`id=eq.${b.id}`} />
      <Link href="/admin/bookings" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Bookings
      </Link>

      <div className="mt-3 flex flex-wrap items-center gap-4">
        <PoojaImage
          pooja={{ slug: b.poojas?.slug ?? b.id, deity: b.poojas?.deity ?? '', image_url: b.poojas?.image_url }}
          alt=""
          ratio="square"
          rounded="2xl"
          eager
          className="h-16 w-16 shrink-0"
        />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{b.booking_code}</p>
          <h1 className="text-2xl font-bold sm:text-3xl">{b.poojas?.name ?? 'Pooja'}</h1>
          <p className="text-sm text-sandalwood-soft">
            {formatDateTimeIST(b.scheduled_start)} – {formatDateTimeIST(b.scheduled_end).split(' · ').pop()} · {b.locality}, {b.city} {b.pincode}
          </p>
        </div>
        <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
      </div>

      {issue && <NoShowPanel issue={issue} />}

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          <BookingActions
            booking={{
              id: b.id,
              booking_code: b.booking_code,
              status: b.status,
              priest_id: b.priest_id,
              requested_priest_id: b.requested_priest_id,
              scheduled_start: b.scheduled_start,
              scheduled_end: b.scheduled_end,
              amount_paid: b.amount_paid,
              assignment_mode: b.assignment_mode,
              dakshina_amount: b.dakshina_amount,
              samagri_amount: b.samagri_amount,
              platform_fee: b.platform_fee,
              discount_amount: b.discount_amount,
              total_amount: b.total_amount,
              price_varies: b.poojas?.price_varies ?? false,
            }}
            priestName={b.priest?.full_name ?? null}
            requestedName={b.requested?.full_name ?? null}
          />

          {b.status === 'PRIEST_EN_ROUTE' && b.priest && (
            <LiveTrackMap bookingId={b.id} panditName={b.priest.full_name} avatarUrl={b.priest.profiles?.avatar_url ?? null} />
          )}

          <section className="card px-5 py-5" aria-labelledby="det-h">
            <h2 id="det-h" className="text-base font-bold">
              Details
            </h2>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              {(
                [
                  ['Muhurat', b.muhurat_label],
                  [
                    'Duration',
                    b.poojas ? (b.poojas.duration_max_minutes ? `${b.poojas.duration_minutes}–${b.poojas.duration_max_minutes} min` : `${b.poojas.duration_minutes} min`) : '—',
                  ],
                  ['Pandits', b.pandits_needed > 1 ? `${b.pandits_needed} — the lead Pandit brings the others` : '1'],
                  ['Assignment', b.assignment_mode === 'AUTO' ? 'Auto-match' : 'Devotee chose a Pandit'],
                  ['Pandit language', b.preferred_language ?? 'Any'],
                  ['Samagri', SAMAGRI_OPTION_LABEL[b.samagri_option]],
                  [
                    'Payment model',
                    b.commission_amount != null
                      ? `Commission: ${formatINR(b.advance_amount)} online + ${formatINR(b.direct_balance ?? 0)} to the Pandit directly`
                      : b.payment_option === 'ADVANCE'
                        ? `Older booking · advance ${formatINR(b.advance_amount)}`
                        : 'Older booking · pay after pooja',
                  ],
                  ['Booked', formatDateTimeIST(b.created_at)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-sand/50 px-3 py-2">
                  <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
                  <dd className="text-sandalwood">{v}</dd>
                </div>
              ))}
            </dl>
            {b.notes && (
              <div className="mt-3 rounded-lg border border-line px-3 py-2 text-sm">
                <p className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">Devotee&apos;s notes</p>
                <p className="whitespace-pre-line text-sandalwood">{b.notes}</p>
              </div>
            )}
            {sankalpam && (sankalpam.gotra || sankalpam.purpose || sankalpam.members.length > 0) && (
              <div className="mt-3 rounded-lg border border-line px-3 py-2 text-sm">
                <p className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">Sankalpam</p>
                {sankalpam.gotra && <p className="text-sandalwood">Gotra: {sankalpam.gotra}</p>}
                {sankalpam.members.map((m, i) => (
                  <p key={i} className="text-sandalwood">
                    {m.name}
                    {m.nakshatra ? ` · ${PANCHANG_NAMES.en.nakshatra[m.nakshatra - 1]}` : ''}
                  </p>
                ))}
                {sankalpam.purpose && <p className="text-sandalwood-soft">Purpose: {sankalpam.purpose}</p>}
              </div>
            )}
            {b.cancel_reason && <p className="mt-3 rounded-lg bg-stone-100 px-3 py-2 text-sm text-muted">Cancellation reason: {b.cancel_reason}</p>}
            {b.status === 'PENDING' && !b.priest_id && b.accept_by && (
              <p className="mt-3 rounded-lg border border-marigold/50 bg-amber-50/70 px-3 py-2 text-sm text-sandalwood">
                No Pandit yet. If no one accepts by <strong>{formatDateTimeIST(b.accept_by)}</strong>, the booking is cancelled automatically and the
                devotee gets a full refund. Assign a Pandit below to keep it.
              </p>
            )}
            <ol className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
              {timeline.map(([k, v]) => (
                <li key={k}>
                  <span className="font-semibold text-sandalwood">{k}</span> {formatDateTimeIST(v as string)}
                </li>
              ))}
            </ol>
          </section>

          {kit && (
            <section className="card px-5 py-5" aria-labelledby="kit-h">
              <div className="flex items-center justify-between gap-2">
                <h2 id="kit-h" className="text-base font-bold">
                  Samagri kit <span className="font-mono text-xs font-normal text-muted">{(kit as OrderWithItems).order_code}</span>
                </h2>
                <OrderStatusBadge status={(kit as OrderWithItems).status} />
              </div>
              <OrderItemsTable items={(kit as OrderWithItems).samagri_order_items} className="mt-3" />
              <div className="mt-3 border-t border-line pt-3">
                <OrderTotals order={kit as OrderWithItems} />
              </div>
            </section>
          )}

          <ChatTranscript bookingId={b.id} initial={msgs} names={names} devoteeId={b.user_id} />

          <section className="card px-5 py-5" aria-labelledby="hist-h">
            <h2 id="hist-h" className="text-base font-bold">
              Admin history
            </h2>
            {auditRows.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No admin actions on this booking yet.</p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {auditRows.map((a) => (
                  <li key={a.id} className="flex flex-wrap justify-between gap-2 border-b border-dashed border-line pb-2">
                    <span>
                      <span className="font-semibold text-sandalwood">{auditSummary(a, names)}</span>
                      <span className="block text-xs text-muted">by {a.admin?.full_name ?? a.admin?.email ?? 'admin'}</span>
                    </span>
                    <span className="text-xs whitespace-nowrap text-muted">{formatDateTimeIST(a.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card px-5 py-5 text-sm" aria-labelledby="dev-h">
            <div className="flex items-center justify-between gap-2">
              <h2 id="dev-h" className="text-base font-bold">
                Devotee
              </h2>
              {b.devotee?.is_blocked && (
                <span className="badge bg-red-50 text-danger ring-1 ring-danger/30">
                  <Ban className="h-3 w-3" aria-hidden /> Blocked
                </span>
              )}
            </div>
            <p className="mt-2 font-semibold text-sandalwood">{b.devotee?.full_name ?? '—'}</p>
            <p className="text-muted">{b.devotee?.email}</p>
            {b.devotee?.phone && <p className="text-muted">Profile mobile: +91 {formatPhone(b.devotee.phone)}</p>}
            {p && (
              <div className="mt-3 rounded-xl bg-sand/60 px-3 py-2.5">
                <p className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">Contact for this pooja (admin only)</p>
                <p className="font-semibold text-sandalwood">{p.contact_name}</p>
                <a href={`tel:+91${p.contact_phone}`} className="inline-flex items-center gap-1 font-semibold text-saffron hover:underline">
                  <Phone className="h-3.5 w-3.5" aria-hidden /> +91 {formatPhone(p.contact_phone)}
                </a>
                <p className="mt-1 flex gap-1.5 text-sandalwood">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
                  <span>
                    {p.address_line}, {b.locality}, {b.city} – {b.pincode}
                  </span>
                </p>
                <a href={mapsLink(p.lat, p.lng)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-2 w-full">
                  <Navigation className="h-4 w-4" aria-hidden /> Open in Maps
                </a>
              </div>
            )}
            {b.devotee && (
              <Link href={`/admin/users?id=${b.devotee.id}`} className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-saffron hover:underline">
                Manage user <ExternalLink className="h-3 w-3" aria-hidden />
              </Link>
            )}
          </section>

          <section className="card px-5 py-5 text-sm" aria-labelledby="pan-h">
            <h2 id="pan-h" className="text-base font-bold">
              Pandit
            </h2>
            {b.priest ? (
              <div className="mt-3">
                <div className="flex items-center gap-3">
                  <PriestAvatar name={b.priest.full_name} url={b.priest.profiles?.avatar_url ?? null} size={48} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-sandalwood">{b.priest.full_name}</p>
                    <p className="text-xs text-muted">
                      {b.priest.base_city} · {VERIFICATION_LABEL[b.priest.verification_status]}
                    </p>
                  </div>
                </div>
                <p className="mt-2 inline-flex items-center gap-1 text-xs text-muted">
                  <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden /> {Number(b.priest.rating_avg).toFixed(1)} ({b.priest.rating_count}) · {b.priest.completed_count} completed
                </p>
                <a href={`tel:+91${b.priest.phone}`} className="mt-2 flex items-center gap-1 font-semibold text-saffron hover:underline">
                  <Phone className="h-3.5 w-3.5" aria-hidden /> +91 {formatPhone(b.priest.phone)} <span className="font-normal text-muted">(admin only)</span>
                </a>
                <Link href={`/admin/pandits/${b.priest.id}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron hover:underline">
                  Pandit record <ExternalLink className="h-3 w-3" aria-hidden />
                </Link>
              </div>
            ) : (
              <p className="mt-2 text-muted">
                {b.status === 'PENDING'
                  ? b.requested
                    ? `Waiting for ${b.requested.full_name} to accept (direct request).`
                    : 'Waiting for a Pandit — open to nearby Pandits.'
                  : 'No Pandit assigned.'}
              </p>
            )}
          </section>

          <section className="card px-5 py-5 text-sm" aria-labelledby="pay-h">
            <div className="flex items-center justify-between gap-2">
              <h2 id="pay-h" className="text-base font-bold">
                Payments
              </h2>
              <StatusBadge tone={b.payment_status === 'PAID' ? 'done' : b.payment_status === 'ADVANCE_PAID' ? 'active' : 'waiting'}>{PAYMENT_STATUS_LABEL[b.payment_status]}</StatusBadge>
            </div>
            <dl className="mt-3 flex flex-col gap-1.5">
              {b.discount_amount > 0 && (
                <div className="order-2 flex justify-between gap-2 text-success">
                  <dt>
                    Offer discount{' '}
                    <Link href="/admin/offers" className="font-mono text-xs font-semibold hover:underline">
                      {b.coupon_code ?? 'automatic'}
                    </Link>
                    <span className="block text-[11px] text-muted">Borne by Yagnika — the Pandit’s Dakshina is unchanged</span>
                  </dt>
                  <dd className="font-semibold">−{formatINR(b.discount_amount)}</dd>
                </div>
              )}
              {(
                (b.commission_amount != null
                  ? [
                      ['Dakshina', b.dakshina_amount],
                      ['Samagri', b.samagri_amount],
                      ...(b.platform_fee > 0 ? [['Platform fee', b.platform_fee] as const] : []),
                      ['Total', b.total_amount],
                      ['Commission (Yagnika)', b.commission_amount],
                      [b.payment_status === 'UNPAID' ? 'Online part (unpaid)' : 'Paid online', b.advance_amount],
                      [b.payment_status === 'PAID' ? 'Paid to Pandit directly ✓' : 'To Pandit directly', b.direct_balance ?? 0],
                      ['Tips', b.tip_amount],
                    ]
                  : [
                      ['Dakshina', b.dakshina_amount],
                      ['Samagri', b.samagri_amount],
                      ['Platform fee', b.platform_fee],
                      ['Total', b.total_amount],
                      ['Paid', b.amount_paid],
                      ['Tips', b.tip_amount],
                    ]) as (readonly [string, number])[]
              ).map(([k, v]) => (
                <div
                  key={k}
                  className={cn(
                    'flex justify-between',
                    k === 'Dakshina' || k === 'Samagri' || k === 'Platform fee' ? 'order-1' : 'order-3',
                    k === 'Total' && 'border-t border-dashed border-line pt-1.5 font-bold',
                  )}
                >
                  <dt className="text-sandalwood-soft">{k}</dt>
                  <dd className="font-semibold">{formatINR(v)}</dd>
                </div>
              ))}
              {b.commission_amount == null && b.status !== 'CANCELLED' && due > 0 && (
                <div className="order-3 flex justify-between text-saffron-dark">
                  <dt>Balance due</dt>
                  <dd className="font-semibold">{formatINR(due)}</dd>
                </div>
              )}
            </dl>
            {pays.length > 0 && (
              <ul className="mt-3 divide-y divide-dashed divide-line border-t border-line pt-2 text-xs">
                {pays.map((x) => (
                  <li key={x.id} className="flex justify-between gap-2 py-1.5">
                    <span>
                      {PAYMENT_PURPOSE_LABEL[x.purpose]} · {x.method === 'CASH' ? 'Cash' : x.method === 'UPI_MANUAL' ? `UPI · UTR ${x.utr ?? '—'}` : 'Razorpay'}
                      <span className="block text-muted">{formatDateTimeIST(x.created_at)}</span>
                    </span>
                    <span className="text-right">
                      <span className="font-semibold">{formatINR(x.amount_paise / 100)}</span>
                      <span className="block text-muted">{x.status}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {b.cancellation_fee > 0 && (
              <p className="mt-3 text-xs text-sandalwood-soft">
                Cancellation fee kept: <span className="font-semibold">{formatINR(b.cancellation_fee)}</span> (credited to the Pandit)
              </p>
            )}
            {(refundDue || b.status === 'CANCELLED') && (
              <RefundPanel kind="BOOKING" id={b.id} label={b.booking_code} manualRpc="admin_mark_refunded" editableAmount className="mt-3" />
            )}
          </section>

          {review && (
            <section className="card px-5 py-5 text-sm" aria-labelledby="rev-h">
              <div className="flex items-center justify-between gap-2">
                <h2 id="rev-h" className="text-base font-bold">
                  Review
                </h2>
                {(review as Review).is_hidden && <span className="badge bg-stone-100 text-muted">Hidden</span>}
              </div>
              <Stars value={(review as Review).rating} className="mt-2" />
              {(review as Review).comment && <p className="mt-1 text-sandalwood">{(review as Review).comment}</p>}
              <Link href={`/admin/reviews?id=${(review as Review).id}`} className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-saffron hover:underline">
                Moderate <ExternalLink className="h-3 w-3" aria-hidden />
              </Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
