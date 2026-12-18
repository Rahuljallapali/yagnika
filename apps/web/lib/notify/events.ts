import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import { formatINR, localized, type Locale, type Translations } from '@yagnika/shared';
import { dictionaries } from '@/lib/i18n/dictionaries';
import { fmt } from '@/lib/i18n/config';
import { formatDateL, formatTimeL } from '@/lib/i18n/format';
import type { PushMessage } from './fcm';
import { Sender, type RunSummary } from './jobs';

/** A row of notification_events, written by the database triggers. */
interface EventRow {
  id: number;
  kind: string;
  ref_id: string | null;
  user_id: string;
  data: Record<string, unknown>;
  created_at: string;
}

interface BookingInfo {
  id: string;
  booking_code: string;
  user_id: string;
  priest_id: string | null;
  scheduled_start: string;
  locality: string | null;
  city: string | null;
  poojas: { name: string; translations: Translations | null } | null;
}

/** Alerts to the admins about bookings no Pandit has taken (English: the admin console is English). */
const ADMIN_KINDS = ['ADMIN_NO_PANDIT', 'ADMIN_WAITING', 'ADMIN_AUTO_CANCELLED', 'ADMIN_NO_SHOW', 'ADMIN_OVERDUE'];
const BOOKING_KINDS = new Set(['BOOKING_ACCEPTED', 'JOB_ASSIGNED', 'JOB_REMOVED', 'BOOKING_RELEASED', 'BOOKING_EN_ROUTE', 'BOOKING_COMPLETED', 'BOOKING_CANCELLED', 'JOB_CANCELLED', 'BOOKING_REFUNDED', 'BOOKING_NO_PANDIT', 'BOOKING_CHECK', 'NO_SHOW_DISMISSED', 'JOB_CHECK', 'JOB_NO_SHOW_REPORTED', 'JOB_RESCHEDULED', 'BOOKING_RESCHEDULED', 'BOOKING_CONFIRMED', 'JOB_SANKALPAM', 'CHAT', ...ADMIN_KINDS]);
/** Events also sent by email (to people with an email address and booking emails on). */
const EMAIL_KINDS = new Set(['PANDIT_AVAILABLE', 'BOOKING_CONFIRMED', 'BOOKING_ACCEPTED', 'BOOKING_RELEASED', 'BOOKING_CANCELLED', 'BOOKING_NO_PANDIT', 'BOOKING_REFUNDED', 'BOOKING_RESCHEDULED', 'NO_SHOW_DISMISSED', 'JOB_ASSIGNED', 'JOB_REMOVED', 'JOB_CANCELLED', 'JOB_RESCHEDULED', 'JOB_NO_SHOW_REPORTED', ...ADMIN_KINDS]);
/** Email only: the devotee has just paid in the app, a push would only repeat the screen. */
const EMAIL_ONLY = new Set(['BOOKING_CONFIRMED']);
/** Older events are dropped: "your Pandit is on the way" is no use hours later. */
const MAX_AGE_MS = 6 * 3_600_000;

const devoteeBooking = (id: string) => ({ url: `/user/bookings/${id}`, appRoute: `/booking/${id}` });
const priestJob = (id: string) => ({ url: `/priest/jobs/${id}`, appRoute: `/job/${id}` });
const text = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');

/** The push message for one event, in the recipient's language (null when it cannot be built). */
export function messageFor(e: EventRow, l: Locale, b: BookingInfo | undefined, names: Map<string, string>): PushMessage | null {
  const E = dictionaries[l].notify.ev;
  if (BOOKING_KINDS.has(e.kind)) {
    if (!b) return null;
    const pooja = b.poojas ? localized({ name: b.poojas.name, translations: b.poojas.translations }, 'name', l) : '';
    const when = { date: formatDateL(b.scheduled_start, l), time: formatTimeL(b.scheduled_start) };
    const place = [b.locality, b.city].filter(Boolean).join(', ');
    const tag = `booking-${b.id}`;
    switch (e.kind) {
      case 'BOOKING_ACCEPTED': {
        const priest = b.priest_id ? names.get(b.priest_id) : undefined;
        return {
          title: fmt(E.acceptedTitle, { pooja }),
          body: priest ? fmt(E.acceptedBody, { priest, ...when }) : `${when.date}, ${when.time}`,
          ...devoteeBooking(b.id),
          tag,
        };
      }
      case 'JOB_ASSIGNED':
        return { title: fmt(E.assignedTitle, { pooja }), body: fmt(E.jobBody, { ...when, place }), ...priestJob(b.id), tag };
      case 'JOB_REMOVED':
        return { title: fmt(E.removedTitle, { pooja }), body: `${when.date}, ${when.time}`, url: '/priest', appRoute: '/jobs', tag };
      case 'JOB_CANCELLED':
        return { title: fmt(E.jobCancelledTitle, { pooja }), body: `${when.date}, ${when.time}`, url: '/priest', appRoute: '/jobs', tag };
      case 'BOOKING_RELEASED':
        return { title: fmt(E.releasedTitle, { pooja }), body: E.releasedBody, ...devoteeBooking(b.id), tag };
      case 'BOOKING_EN_ROUTE':
        return { title: E.enRouteTitle, body: fmt(E.enRouteBody, { pooja }), ...devoteeBooking(b.id), tag };
      case 'BOOKING_COMPLETED':
        return { title: fmt(E.completedTitle, { pooja }), body: E.completedBody, ...devoteeBooking(b.id), tag };
      case 'BOOKING_CANCELLED':
        return { title: fmt(E.cancelledTitle, { pooja }), body: fmt(E.cancelledBody, when), ...devoteeBooking(b.id), tag };
      case 'BOOKING_REFUNDED':
        return { title: fmt(E.refundTitle, { pooja }), body: E.refundBody, ...devoteeBooking(b.id), tag: `refund-${b.id}` };
      case 'BOOKING_NO_PANDIT':
        return { title: E.noPanditTitle, body: fmt(E.noPanditBody, { pooja, date: when.date }), ...devoteeBooking(b.id), tag };
      case 'BOOKING_CHECK':
        return { title: fmt(E.checkTitle, { pooja }), body: E.checkBody, ...devoteeBooking(b.id), tag };
      case 'NO_SHOW_DISMISSED':
        return { title: fmt(E.noShowDismissedTitle, { pooja }), body: E.noShowDismissedBody, ...devoteeBooking(b.id), tag };
      case 'JOB_CHECK':
        return { title: fmt(E.jobCheckTitle, { pooja }), body: E.jobCheckBody, ...priestJob(b.id), tag };
      case 'JOB_NO_SHOW_REPORTED':
        return { title: fmt(E.noShowReportedTitle, { pooja }), body: E.noShowReportedBody, ...priestJob(b.id), tag };
      case 'JOB_RESCHEDULED':
        return e.data.kept === false
          ? { title: fmt(E.jobMovedAwayTitle, { pooja }), body: fmt(E.jobMovedAwayBody, when), url: '/priest', appRoute: '/jobs', tag }
          : { title: fmt(E.jobMovedTitle, { pooja }), body: fmt(E.jobMovedBody, when), ...priestJob(b.id), tag };
      case 'JOB_SANKALPAM':
        return { title: fmt(E.sankalpamTitle, { pooja }), body: E.sankalpamBody, ...priestJob(b.id), tag };
      case 'BOOKING_CONFIRMED':
        return { title: fmt(E.confirmedTitle, { pooja }), body: fmt(E.confirmedBody, { code: b.booking_code, ...when }), ...devoteeBooking(b.id), tag };
      case 'BOOKING_RESCHEDULED':
        return { title: fmt(E.bookingMovedTitle, { pooja }), body: fmt(E.bookingMovedBody, when), ...devoteeBooking(b.id), tag };
      case 'ADMIN_NO_PANDIT':
      case 'ADMIN_WAITING':
      case 'ADMIN_NO_SHOW':
      case 'ADMIN_OVERDUE':
      case 'ADMIN_AUTO_CANCELLED': {
        const at = `${b.booking_code} · ${pooja} · ${formatDateL(b.scheduled_start, 'en')}, ${formatTimeL(b.scheduled_start)}${place ? ` · ${place}` : ''}`;
        const deadline = typeof e.data.accept_by === 'string' ? `${formatDateL(e.data.accept_by, 'en')}, ${formatTimeL(e.data.accept_by)}` : '';
        const admin = { url: `/admin/bookings/${b.id}`, appRoute: '/', tag: `admin-${b.id}` };
        if (e.kind === 'ADMIN_NO_PANDIT') return { title: 'No Pandit can take a booking', body: `${at}. No available Pandit serves this address, or all declined. Assign one by hand.`, ...admin };
        if (e.kind === 'ADMIN_NO_SHOW')
          return {
            title: 'Devotee reports the Pandit did not come',
            body: `${at}. ${e.data.arrived === true ? 'The Pandit had entered the arrival code.' : 'The arrival code was never entered.'} Review it on the booking page.`,
            ...admin,
          };
        if (e.kind === 'ADMIN_OVERDUE') return { title: 'Booking not completed after the pooja time', body: `${at}. Check with the devotee and the Pandit.`, ...admin };
        if (e.kind === 'ADMIN_WAITING')
          return { title: 'Booking still waiting for a Pandit', body: `${at}.${deadline ? ` Cancelled automatically at ${deadline} if no one accepts.` : ''}`, ...admin };
        const amount = Number(e.data.amount) || 0;
        const online = Math.min(amount, Number(e.data.online) || 0);
        const refund = [
          online > 0 ? ` Approve the ${formatINR(online)} Razorpay refund on the booking page.` : '',
          amount > online ? ` Return ${formatINR(amount - online)} paid by UPI yourself.` : '',
        ].join('');
        return { title: 'Booking cancelled: no Pandit', body: `${at}.${refund}`, ...admin };
      }
      case 'CHAT': {
        const sender = names.get(String(e.data.sender ?? ''));
        const toPriest = e.data.to_priest === true;
        return {
          title: sender ? fmt(E.chatTitle, { name: sender }) : fmt(E.chatTitleNoName, { pooja }),
          body: text(e.data.body) || pooja,
          ...(toPriest ? { url: `/priest/jobs/${b.id}`, appRoute: `/job/chat/${b.id}` } : { url: `/user/bookings/${b.id}`, appRoute: `/booking/chat/${b.id}` }),
          tag: `chat-${b.id}`,
        };
      }
    }
    return null;
  }
  switch (e.kind) {
    case 'ORDER_STATUS': {
      const status = String(e.data.status ?? '') as keyof typeof E.orderTitle;
      if (!E.orderTitle[status] || !e.ref_id) return null;
      return { title: E.orderTitle[status], body: fmt(E.orderBody, { code: text(e.data.code) }), url: `/user/orders/${e.ref_id}`, appRoute: `/orders/${e.ref_id}`, tag: `order-${e.ref_id}` };
    }
    case 'SUPPORT_REPLY':
      if (!e.ref_id) return null;
      return { title: E.supportTitle, body: text(e.data.body), url: `/support/${e.ref_id}`, appRoute: `/support/${e.ref_id}`, tag: `support-${e.ref_id}` };
    case 'PANDIT_AVAILABLE': {
      const slug = text(e.data.slug);
      if (!slug) return null;
      const pooja = localized({ name: text(e.data.name), translations: (e.data.translations ?? null) as Translations | null }, 'name', l);
      return { title: fmt(E.availableTitle, { pooja }), body: E.availableBody, url: `/user/book/${slug}`, appRoute: `/book/${slug}`, tag: `available-${slug}` };
    }
    case 'PRIEST_APPROVED':
      return { title: E.approvedTitle, body: E.approvedBody, url: '/priest', appRoute: '/leads', tag: 'priest-status' };
    case 'PRIEST_REJECTED':
      return { title: E.rejectedTitle, body: E.rejectedBody, url: '/priest', appRoute: '/activation', tag: 'priest-status' };
    case 'PAYOUT': {
      const amount = Number(e.data.amount);
      if (!Number.isFinite(amount)) return null;
      return { title: fmt(E.payoutTitle, { amount: formatINR(amount) }), body: E.payoutBody, url: '/priest/earnings', appRoute: '/payouts', tag: `payout-${e.ref_id}` };
    }
  }
  return null;
}

/** Booking updates, chat, samagri orders, support replies, Pandit approval and payouts. */
export async function runEvents(db: SupabaseClient, origin: string): Promise<RunSummary> {
  const s = new Sender(db, origin);
  const { data, error } = await db.rpc('claim_notification_events', { p_limit: 300 });
  if (error) throw new Error(`claim_notification_events: ${error.message}`);
  const now = Date.now();
  const events = ((data ?? []) as EventRow[]).filter((e) => now - Date.parse(e.created_at) < MAX_AGE_MS);
  s.summary.events = events.length;
  if (!events.length) return s.finish();

  // Bookings the events are about, and the names to show (the Pandit, the chat sender).
  const bookingIds = [...new Set(events.filter((e) => BOOKING_KINDS.has(e.kind) && e.ref_id).map((e) => e.ref_id as string))];
  const bookings = new Map<string, BookingInfo>();
  if (bookingIds.length) {
    const { data: rows, error: bErr } = await db
      .from('bookings')
      .select('id, booking_code, user_id, priest_id, scheduled_start, locality, city, poojas(name, translations)')
      .in('id', bookingIds);
    if (bErr) throw new Error(`bookings: ${bErr.message}`);
    for (const b of (rows ?? []) as unknown as BookingInfo[]) bookings.set(b.id, b);
  }
  const nameIds = new Set<string>();
  for (const e of events) {
    if (e.kind === 'BOOKING_ACCEPTED') {
      const p = bookings.get(e.ref_id ?? '')?.priest_id;
      if (p) nameIds.add(p);
    }
    if (e.kind === 'CHAT' && typeof e.data.sender === 'string') nameIds.add(e.data.sender);
  }
  const names = new Map<string, string>();
  if (nameIds.size) {
    const { data: people } = await db.from('profiles').select('id, full_name').in('id', [...nameIds]);
    for (const p of people ?? []) if (p.full_name?.trim()) names.set(p.id, p.full_name.trim());
  }

  const recipients = await s.recipients(events.map((e) => e.user_id));
  for (const e of events) {
    const r = recipients.get(e.user_id);
    if (!r) continue;
    const b = e.ref_id ? bookings.get(e.ref_id) : undefined;
    const m = messageFor(e, r.locale, b, names);
    if (!m) continue;
    if (r.tokens.length && !EMAIL_ONLY.has(e.kind)) await s.push(r.tokens, m);
    if (EMAIL_KINDS.has(e.kind)) {
      const N = dictionaries[r.locale].notify;
      const admin = ADMIN_KINDS.includes(e.kind);
      const detail = b ? `#${b.booking_code} · ${formatDateL(b.scheduled_start, admin ? 'en' : r.locale)}, ${formatTimeL(b.scheduled_start)}` : '';
      await s.email(
        r,
        m.title,
        { title: m.title, lines: [m.body, detail].filter(Boolean), cta: m.url ? { label: admin ? 'Open in the admin console' : N.openBooking, url: `${s.origin}${m.url}` } : undefined },
        admin ? 'You get this email as a Yagnika admin.' : N.bookingEmailFooter,
      );
    }
  }
  return s.finish();
}
