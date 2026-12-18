import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { BOOKING_STATUS_META, formatDateTimeIST, formatINR, PAYMENT_STATUS_LABEL, type Booking, type BookingStatus } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/brand/Ornament';
import { StatusBadge } from '@/components/ui/Feedback';
import { PoojaImage } from '@/components/media/PoojaImage';
import { LiveBookingsRefresher } from '@/components/booking/LiveBookingsRefresher';
import { istDayEnd, istDayStart, pageParam, Pagination, searchTerm } from '../_ui/Pagination';
import { urgencyOf } from './urgency';

export const metadata: Metadata = { title: 'Bookings' };

const PAGE_SIZE = 25;
const OPEN: BookingStatus[] = ['PENDING', 'ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'];
const STATUSES = Object.keys(BOOKING_STATUS_META) as BookingStatus[];

type SP = { status?: string; q?: string; from?: string; to?: string; page?: string };

export type AdminBookingRow = Booking & {
  poojas: { name: string; slug: string; deity: string; image_url: string | null } | null;
  devotee: { full_name: string | null; email: string | null } | null;
  priest: { full_name: string } | null;
  requested: { full_name: string } | null;
};

const nowIso = () => new Date().toISOString();
/** Open bookings this long past their end time count as overdue (no one marked them complete). */
const overdueBefore = () => new Date(Date.now() - 3 * 3600_000).toISOString();

export default async function AdminBookingsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/bookings');
  const status = sp.status ?? 'OPEN';
  const page = pageParam(sp.page);
  const q = searchTerm(sp.q);

  let query = supabase
    .from('bookings')
    .select(
      '*, poojas(name, slug, deity, image_url), devotee:profiles!bookings_user_id_fkey(full_name, email), priest:priests!bookings_priest_id_fkey(full_name), requested:priests!bookings_requested_priest_id_fkey(full_name)',
      { count: 'exact' },
    );

  const { data: openIssues } = await supabase.from('booking_issues').select('booking_id').eq('status', 'OPEN').limit(500);
  const issueIds = (openIssues ?? []).map((r: { booking_id: string }) => r.booking_id);

  if (status === 'OPEN') query = query.in('status', OPEN);
  else if (status === 'NO_SHOW') query = query.in('id', issueIds.length ? issueIds : ['00000000-0000-0000-0000-000000000000']);
  else if (status === 'OVERDUE') query = query.in('status', ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS']).lt('scheduled_end', overdueBefore());
  else if (status === 'NEEDS_PANDIT') query = query.eq('status', 'PENDING').is('priest_id', null).gt('scheduled_end', nowIso());
  else if (STATUSES.includes(status as BookingStatus)) query = query.eq('status', status);

  const from = istDayStart(sp.from);
  const to = istDayEnd(sp.to);
  if (from) query = query.gte('scheduled_start', from);
  if (to) query = query.lt('scheduled_start', to);

  if (q) {
    // Devotee name / email / phone → their ids; combined with code, city, locality and pincode.
    const { data: people } = await supabase
      .from('profiles')
      .select('id')
      .or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`)
      .limit(200);
    const ids = (people ?? []).map((p: { id: string }) => p.id);
    const parts = [`booking_code.ilike.%${q}%`, `city.ilike.%${q}%`, `locality.ilike.%${q}%`, `pincode.ilike.%${q}%`];
    if (ids.length) parts.push(`user_id.in.(${ids.join(',')})`);
    query = query.or(parts.join(','));
  }

  // Upcoming work soonest-first (urgent unassigned bookings surface at the top); history newest-first.
  const upcomingFirst = status === 'OPEN' || status === 'OVERDUE' || status === 'NEEDS_PANDIT' || status === 'PENDING' || status === 'ACCEPTED' || status === 'PRIEST_EN_ROUTE' || status === 'IN_PROGRESS';
  query = upcomingFirst
    ? query.order('scheduled_start', { ascending: true })
    : status === 'ALL'
      ? query.order('created_at', { ascending: false })
      : query.order('scheduled_start', { ascending: false });
  query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const [{ data, error, count }, { count: needsCount }, { count: overdueCount }] = await Promise.all([
    query,
    supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('status', 'PENDING').is('priest_id', null).gt('scheduled_end', nowIso()),
    supabase.from('bookings').select('id', { count: 'exact', head: true }).in('status', ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS']).lt('scheduled_end', overdueBefore()),
  ]);
  if (error) throw new Error(`Could not load bookings: ${error.message}`);
  const rows = (data ?? []) as unknown as AdminBookingRow[];
  const nowMs = Date.parse(nowIso());

  const filters: { v: string; l: string; n?: number | null }[] = [
    { v: 'OPEN', l: 'Open' },
    { v: 'NEEDS_PANDIT', l: 'Needs a Pandit', n: needsCount },
    { v: 'NO_SHOW', l: 'No-show reports', n: issueIds.length },
    { v: 'OVERDUE', l: 'Not completed', n: overdueCount },
    ...STATUSES.map((s) => ({ v: s, l: BOOKING_STATUS_META[s].label })),
    { v: 'ALL', l: 'All' },
  ];
  const linkFor = (v: string) => {
    const p = new URLSearchParams();
    if (v !== 'OPEN') p.set('status', v);
    if (sp.q) p.set('q', sp.q);
    if (sp.from) p.set('from', sp.from);
    if (sp.to) p.set('to', sp.to);
    const s = p.toString();
    return s ? `/admin/bookings?${s}` : '/admin/bookings';
  };

  return (
    <div>
      <LiveBookingsRefresher />
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Bookings"
        subtitle="Devotees can still pick a Pandit, auto-match or let nearby Pandits accept — and you can accept, assign, reassign or release any booking here."
      />

      <nav aria-label="Booking status filter" className="mt-6 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link key={f.v} href={linkFor(f.v)} className="chip text-xs" data-active={status === f.v} aria-current={status === f.v ? 'page' : undefined}>
            {f.l}
            {typeof f.n === 'number' && f.n > 0 && <span className={cn('rounded-full px-1.5 text-[10px] font-bold', status === f.v ? 'bg-white/25' : 'bg-danger text-white')}>{f.n}</span>}
          </Link>
        ))}
      </nav>

      <form method="get" className="card mt-4 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        {status !== 'OPEN' && <input type="hidden" name="status" value={status} />}
        <div>
          <label htmlFor="b-q" className="label">
            Search
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input id="b-q" name="q" defaultValue={sp.q ?? ''} className="input pl-10" placeholder="Booking code, city, locality, devotee name or email" />
          </div>
        </div>
        <div>
          <label htmlFor="b-from" className="label">
            Pooja from
          </label>
          <input id="b-from" type="date" name="from" defaultValue={sp.from ?? ''} className="input" />
        </div>
        <div>
          <label htmlFor="b-to" className="label">
            To
          </label>
          <input id="b-to" type="date" name="to" defaultValue={sp.to ?? ''} className="input" />
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Apply
          </button>
          <Link href={status === 'OPEN' ? '/admin/bookings' : `/admin/bookings?status=${status}`} className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Booking</th>
              <th className="px-4 py-3">Scheduled</th>
              <th className="px-4 py-3">Devotee</th>
              <th className="px-4 py-3">Pandit</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-muted">
                  No bookings match these filters.
                </td>
              </tr>
            )}
            {rows.map((b) => {
              const u = urgencyOf(b, nowMs);
              return (
                <tr key={b.id} className={cn('hover:bg-sand/30', u?.level === 'urgent' && 'bg-red-50/60')}>
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      <PoojaImage
                        pooja={{ slug: b.poojas?.slug ?? b.id, deity: b.poojas?.deity ?? '', image_url: b.poojas?.image_url }}
                        alt=""
                        ratio="square"
                        rounded="xl"
                        className="h-11 w-11 shrink-0"
                      />
                      <div className="min-w-0">
                        <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                          {b.poojas?.name ?? 'Pooja'}
                        </Link>
                        <span className="block font-mono text-xs text-muted">
                          {b.booking_code} · {b.locality}, {b.city}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {formatDateTimeIST(b.scheduled_start)}
                    {u && (
                      <span className={cn('mt-0.5 block text-xs font-semibold', u.level === 'urgent' ? 'text-danger' : u.level === 'past' ? 'text-muted' : 'text-amber-700')}>{u.label}</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    {b.devotee?.full_name ?? '—'}
                    <span className="block text-xs text-muted">{b.devotee?.email ?? ''}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {b.priest && b.priest_id ? (
                      <Link href={`/admin/pandits/${b.priest_id}`} className="font-medium text-sandalwood hover:text-saffron hover:underline">
                        {b.priest.full_name}
                      </Link>
                    ) : b.status === 'PENDING' ? (
                      <span className="text-xs">
                        <span className="font-semibold text-danger">Needs a Pandit</span>
                        {b.requested && <span className="block text-muted">Requested: {b.requested.full_name}</span>}
                        <span className="block text-muted">{b.assignment_mode === 'AUTO' ? 'Auto-match' : 'Devotee’s choice'}</span>
                      </span>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5">
                    <StatusBadge tone={BOOKING_STATUS_META[b.status].tone}>{BOOKING_STATUS_META[b.status].label}</StatusBadge>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <span className="font-semibold">{formatINR(b.total_amount)}</span>
                    <span className="block text-[11px] text-muted">{PAYMENT_STATUS_LABEL[b.payment_status]}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link href={`/admin/bookings/${b.id}`} className={cn('btn-sm', u?.level === 'urgent' ? 'btn-primary' : 'btn-outline')}>
                      Manage <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                    </Link>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination basePath="/admin/bookings" params={sp} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </div>
  );
}
