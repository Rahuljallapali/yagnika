import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Ban, ChevronLeft, Phone } from 'lucide-react';
import {
  BOOKING_STATUS_META,
  formatDateTimeIST,
  formatINR,
  PAYMENT_STATUS_LABEL,
  todayIST,
  VERIFICATION_LABEL,
  type AdminAuditEntry,
  type Booking,
  type Priest,
  type PriestKyc,
  type PriestPayout,
  type PriestReportRow,
  type Review,
} from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { cn, formatPhone } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';
import { RangeControls } from '../../_ui/RangeControls';
import { resolveRange } from '../../_ui/range';
import { ReviewModeration, type AdminReviewRow } from '../../reviews/ReviewModeration';
import { auditSummary, ACTION_LABEL } from '../../activity/audit';
import { PanditActions, PanditEarningsChart } from './PanditActions';
import { AdminGallery } from './AdminGallery';
import { KycPanel, kycOf } from '../../_ui/KycPanel';
import { RefundPanel } from '../../_ui/RefundPanel';
import { StrikeRecord, type StrikeRow } from './StrikeRecord';

export const metadata: Metadata = { title: 'Pandit' };

type SP = { range?: string; from?: string; to?: string };
type BookingRow = Booking & { poojas: { name: string } | null };
type DeclineRow = { booking_id: string; created_at: string; bookings: { id: string; booking_code: string; scheduled_start: string; status: Booking['status']; poojas: { name: string } | null } | null };
type AuditRow = AdminAuditEntry & { admin: { full_name: string | null; email: string | null } | null };

/** Start of the 90-day reliability window. */
function ninetyDaysAgo() {
  return new Date(Date.now() - 90 * 86_400_000).toISOString();
}

const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default async function AdminPanditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], `/admin/pandits/${id}`);
  if (!isUuid(id)) notFound();
  const range = resolveRange(sp, 'year');
  const today = todayIST();

  const { data: priestRow } = await supabase.from('priests').select('*, profiles!priests_id_fkey(email, avatar_url, is_blocked, blocked_reason, created_at), priest_kyc(*)').eq('id', id).maybeSingle();
  if (!priestRow) notFound();
  const p = priestRow as Priest & { profiles: { email: string | null; avatar_url: string | null; is_blocked: boolean; blocked_reason: string | null; created_at: string } | null };

  const [{ data: inRange }, { data: allTime }, { data: bookings }, { data: declines }, { data: payouts }, { data: reviews }, { data: audit }, { data: specs }, { data: strikes }] = await Promise.all([
    supabase.rpc('admin_priest_report', { p_from: range.from, p_to: range.to }),
    supabase.rpc('admin_priest_report', { p_from: '2020-01-01', p_to: today }),
    supabase.from('bookings').select('*, poojas(name)').eq('priest_id', id).order('scheduled_start', { ascending: false }).limit(1000),
    supabase.from('booking_declines').select('booking_id, created_at, bookings(id, booking_code, scheduled_start, status, poojas(name))').eq('priest_id', id).order('created_at', { ascending: false }).limit(300),
    supabase.from('priest_payouts').select('*').eq('priest_id', id).order('paid_at', { ascending: false }).limit(300),
    supabase.from('reviews').select('*, priests(id, full_name), bookings(id, booking_code)').eq('priest_id', id).order('created_at', { ascending: false }).limit(200),
    supabase
      .from('admin_audit_log')
      .select('*, admin:profiles!admin_audit_log_admin_id_fkey(full_name, email)')
      .or(`entity_id.eq.${id},details->>priest_id.eq.${id},details->>previous_priest_id.eq.${id}`)
      .order('created_at', { ascending: false })
      .limit(100),
    p.specializations.length ? supabase.from('poojas').select('slug, name').in('slug', p.specializations) : Promise.resolve({ data: [] }),
    supabase
      .from('priest_strikes')
      .select('id, kind, note, created_at, created_by, bookings(id, booking_code, scheduled_start, poojas(name))')
      .eq('priest_id', id)
      .order('created_at', { ascending: false })
      .limit(200),
  ]);
  const r = ((inRange ?? []) as PriestReportRow[]).find((x) => x.priest_id === id);
  const a = ((allTime ?? []) as PriestReportRow[]).find((x) => x.priest_id === id);
  const jobs = (bookings ?? []) as BookingRow[];
  const declined = (declines ?? []) as unknown as DeclineRow[];
  const pays = (payouts ?? []) as PriestPayout[];
  const auditRows = (audit ?? []) as AuditRow[];
  const specName = new Map(((specs ?? []) as { slug: string; name: string }[]).map((s) => [s.slug, s.name]));

  // Last 12 months of Dakshina + tips (completed poojas, IST months).
  const months: string[] = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - i, 1));
    months.push(d.toISOString().slice(0, 7));
  }
  const dak = months.map(() => 0);
  const tip = months.map(() => 0);
  for (const b of jobs) {
    if (b.status !== 'COMPLETED' || !b.completed_at) continue;
    const m = new Date(Date.parse(b.completed_at) + 5.5 * 3600e3).toISOString().slice(0, 7);
    const i = months.indexOf(m);
    if (i >= 0) {
      dak[i] += b.dakshina_amount;
      tip[i] += b.tip_amount;
    }
  }

  const kpis = (x: PriestReportRow | undefined) => [
    ['Accepted', x?.accepted ?? 0],
    ['Completed', x?.completed ?? 0],
    ['Cancelled', x?.cancelled ?? 0],
    ['Declined / released', x?.declined_or_released ?? 0],
    ['Dakshina', formatINR(x?.dakshina ?? 0)],
    ['Tips', formatINR(x?.tips ?? 0)],
    ['Cash collected', formatINR(x?.cash_collected ?? 0)],
    ['Paid out', formatINR(x?.paid_out ?? 0)],
  ];
  const balance = a?.balance ?? r?.balance ?? 0;
  const tone = p.verification_status === 'APPROVED' ? 'done' : p.verification_status === 'PENDING' ? 'waiting' : 'cancelled';

  return (
    <div>
      <Link href="/admin/priests?status=" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Pandits
      </Link>

      <section className="card-arch mt-3 px-5 pt-7 pb-6" aria-labelledby="pd-name">
        <div className="flex flex-wrap items-start gap-5">
          <PriestAvatar name={p.full_name} url={p.profiles?.avatar_url ?? null} size={88} />
          <div className="min-w-0 flex-1">
            <p className="eyebrow">Pandit</p>
            <h1 id="pd-name" className="text-2xl font-bold sm:text-3xl">
              {p.full_name}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <StatusBadge tone={tone}>{VERIFICATION_LABEL[p.verification_status]}</StatusBadge>
              <StatusBadge tone={p.is_verified_paid ? 'done' : 'waiting'}>{p.is_verified_paid ? 'Fee paid' : 'Fee unpaid'}</StatusBadge>
              <StatusBadge tone={p.is_available ? 'done' : 'neutral'}>{p.is_available ? 'Available' : 'Away'}</StatusBadge>
              {p.profiles?.is_blocked && (
                <span className="badge bg-red-50 text-danger ring-1 ring-danger/30">
                  <Ban className="h-3 w-3" aria-hidden /> Blocked{p.profiles.blocked_reason ? `: ${p.profiles.blocked_reason}` : ''}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm text-sandalwood-soft">
              {p.base_city} · {p.service_radius_km} km radius · {p.years_experience} yrs · joined {formatDateTimeIST(p.created_at)}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
              <a href={`tel:+91${p.phone}`} className="inline-flex items-center gap-1 font-semibold text-saffron hover:underline">
                <Phone className="h-3.5 w-3.5" aria-hidden /> +91 {formatPhone(p.phone)}
              </a>
              <span className="text-xs text-muted">admin only</span>
              {p.profiles?.email && <span className="text-muted">{p.profiles.email}</span>}
            </p>
            {p.verification_notes && <p className="mt-2 rounded-lg bg-sand/60 px-3 py-1.5 text-xs text-sandalwood">Note: {p.verification_notes}</p>}
          </div>
          <div className="w-full sm:w-auto">
            <PanditActions priestId={p.id} name={p.full_name} status={p.verification_status} blocked={!!p.profiles?.is_blocked} idProofPath={p.id_proof_path} />
          </div>
        </div>
        <dl className="mt-5 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              ['Qualification', p.vedic_qualification],
              ['Pathshala', p.vedic_school],
              ['Gotra', p.gotra],
              ['Languages', p.languages.join(', ')],
              ['Specialisations', p.specializations.length ? p.specializations.map((s) => specName.get(s) ?? s).join(', ') : 'All poojas'],
              ['Rating', p.rating_count ? `★ ${Number(p.rating_avg).toFixed(1)} (${p.rating_count} reviews)` : 'No reviews yet'],
            ] as const
          ).map(([k, v]) => (
            <div key={k} className="rounded-lg bg-sand/50 px-3 py-2">
              <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
              <dd className="text-sandalwood">{v || '—'}</dd>
            </div>
          ))}
        </dl>
        {p.bio && <p className="mt-3 text-sm text-sandalwood-soft italic">“{p.bio}”</p>}
        {p.is_verified_paid && (p.verification_status === 'PENDING' || p.verification_status === 'REJECTED') && (
          <RefundPanel kind="ONBOARDING" id={p.id} label={`${p.full_name}’s joining fee`} className="mt-4" />
        )}
      </section>

      <section aria-labelledby="pd-kyc" className="card mt-6 px-5 py-5">
        <h2 id="pd-kyc" className="mb-3 text-base font-bold">
          KYC &amp; payout account
        </h2>
        <KycPanel kyc={kycOf((priestRow as { priest_kyc?: PriestKyc | PriestKyc[] | null } | null)?.priest_kyc)} />
      </section>

      {Array.isArray(p.gallery) && p.gallery.length > 0 && (
        <section aria-labelledby="pd-photos" className="card mt-6 px-5 py-5">
          <h2 id="pd-photos" className="mb-1 text-base font-bold">
            Pooja photos (public)
          </h2>
          <p className="mb-3 text-sm text-muted">Shown on the Pandit’s public profile. Remove anything unsuitable — phone numbers, unrelated or inappropriate images.</p>
          <AdminGallery priestId={p.id} name={p.full_name} paths={p.gallery} />
        </section>
      )}

      <section aria-labelledby="pd-kpi" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="pd-kpi" className="text-xl font-bold">
            Work &amp; earnings
          </h2>
          <p className={cn('font-heading text-lg font-bold', balance > 0 ? 'text-success' : balance < 0 ? 'text-danger' : 'text-muted')}>
            Balance {balance < 0 ? `− ${formatINR(-balance)}` : formatINR(balance)}{' '}
            <span className="font-sans text-xs font-normal text-muted">{balance > 0 ? 'Yagnika owes' : balance < 0 ? 'Pandit owes' : 'settled'} · all-time</span>
          </p>
        </div>
        <RangeControls basePath={`/admin/pandits/${id}`} range={range} showBucket={false} />
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {(
            [
              [range.label, r],
              ['All time', a],
            ] as const
          ).map(([label, x]) => (
            <div key={label} className="card p-4">
              <p className="text-xs font-bold tracking-widest text-gold-deep uppercase">{label}</p>
              <dl className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {kpis(x).map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[11px] text-muted">{k}</dt>
                    <dd className="font-heading text-lg font-bold text-sandalwood">{v}</dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <PanditEarningsChart labels={months.map((m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`)} dakshina={dak} tips={tip} />
        </div>
      </section>

      <section aria-labelledby="pd-jobs" className="mt-10">
        <h2 id="pd-jobs" className="text-xl font-bold">
          Booking history ({jobs.length})
        </h2>
        <div className="card mt-3 max-h-[36rem] overflow-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="sticky top-0 bg-sand text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Pooja</th>
                <th className="px-4 py-3">Area</th>
                <th className="px-4 py-3 text-right">Dakshina</th>
                <th className="px-4 py-3 text-right">Tip</th>
                <th className="px-4 py-3 text-right">Booking total</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {jobs.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-muted">
                    No bookings yet.
                  </td>
                </tr>
              )}
              {jobs.map((b) => (
                <tr key={b.id} className="hover:bg-sand/30">
                  <td className="px-4 py-2 whitespace-nowrap">{formatDateTimeIST(b.scheduled_start)}</td>
                  <td className="px-4 py-2">
                    <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                      {b.poojas?.name ?? 'Pooja'}
                    </Link>
                    <span className="block font-mono text-xs text-muted">{b.booking_code}</span>
                  </td>
                  <td className="px-4 py-2 text-xs">
                    {b.locality}, {b.city}
                  </td>
                  <td className="px-4 py-2 text-right">{formatINR(b.dakshina_amount)}</td>
                  <td className="px-4 py-2 text-right">{b.tip_amount ? formatINR(b.tip_amount) : '—'}</td>
                  <td className="px-4 py-2 text-right">{formatINR(b.total_amount)}</td>
                  <td className="px-4 py-2">
                    <StatusBadge tone={BOOKING_STATUS_META[b.status].tone}>{BOOKING_STATUS_META[b.status].label}</StatusBadge>
                  </td>
                  <td className="px-4 py-2 text-xs">{PAYMENT_STATUS_LABEL[b.payment_status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <StrikeRecord strikes={(strikes ?? []) as unknown as StrikeRow[]} since={ninetyDaysAgo()} />

      <div className="mt-10 grid gap-8 xl:grid-cols-2">
        <section aria-labelledby="pd-dec">
          <h2 id="pd-dec" className="text-xl font-bold">
            Declined / released ({declined.length})
          </h2>
          <div className="card mt-3 max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-sand text-xs tracking-wider text-gold-deep uppercase">
                <tr>
                  <th className="px-4 py-3">When</th>
                  <th className="px-4 py-3">Booking</th>
                  <th className="px-4 py-3">Now</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {declined.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-muted">
                      Never declined or released a booking.
                    </td>
                  </tr>
                )}
                {declined.map((d) => (
                  <tr key={d.booking_id}>
                    <td className="px-4 py-2 text-xs whitespace-nowrap">{formatDateTimeIST(d.created_at)}</td>
                    <td className="px-4 py-2">
                      {d.bookings ? (
                        <Link href={`/admin/bookings/${d.bookings.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                          {d.bookings.poojas?.name ?? 'Pooja'}
                        </Link>
                      ) : (
                        '—'
                      )}
                      {d.bookings && (
                        <span className="block text-xs text-muted">
                          {d.bookings.booking_code} · {formatDateTimeIST(d.bookings.scheduled_start)}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2">{d.bookings && <StatusBadge tone={BOOKING_STATUS_META[d.bookings.status].tone}>{BOOKING_STATUS_META[d.bookings.status].label}</StatusBadge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section aria-labelledby="pd-pay">
          <div className="flex items-center justify-between gap-2">
            <h2 id="pd-pay" className="text-xl font-bold">
              Payouts ({pays.length})
            </h2>
            <Link href={`/admin/payouts?priest=${id}`} className="btn-ghost btn-sm">
              Record payout
            </Link>
          </div>
          <div className="card mt-3 max-h-96 overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-sand text-xs tracking-wider text-gold-deep uppercase">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Method / ref</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pays.length === 0 && (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-muted">
                      No payouts recorded.
                    </td>
                  </tr>
                )}
                {pays.map((x) => (
                  <tr key={x.id}>
                    <td className="px-4 py-2 text-xs whitespace-nowrap">{formatDateTimeIST(x.paid_at)}</td>
                    <td className={cn('px-4 py-2 font-semibold', x.direction === 'TO_PRIEST' ? 'text-success' : 'text-saffron-dark')}>{x.direction === 'TO_PRIEST' ? 'Paid to Pandit' : 'Received'}</td>
                    <td className="px-4 py-2 text-xs">
                      {x.method}
                      {x.reference && <span className="block font-mono text-muted">{x.reference}</span>}
                    </td>
                    <td className="px-4 py-2 text-right font-semibold">{formatINR(x.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <section aria-labelledby="pd-rev" className="mt-10">
        <h2 id="pd-rev" className="text-xl font-bold">
          Reviews ({(reviews ?? []).length})
        </h2>
        <ReviewModeration reviews={(reviews ?? []) as (Review & AdminReviewRow)[]} />
        {(reviews ?? []).length === 0 && <p className="mt-2 text-sm text-muted">No reviews yet.</p>}
      </section>

      <section aria-labelledby="pd-act" className="mt-10">
        <h2 id="pd-act" className="text-xl font-bold">
          Admin activity
        </h2>
        {auditRows.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No admin actions concerning this Pandit.</p>
        ) : (
          <ul className="card mt-3 divide-y divide-line">
            {auditRows.map((x) => (
              <li key={x.id} className="flex flex-wrap justify-between gap-2 px-4 py-2.5 text-sm">
                <span>
                  <span className="font-semibold text-sandalwood">{ACTION_LABEL[x.action] ?? x.action}</span>
                  <span className="block text-xs text-sandalwood-soft">{auditSummary(x, { [id]: p.full_name })}</span>
                  {x.entity === 'booking' && x.entity_id && (
                    <Link href={`/admin/bookings/${x.entity_id}`} className="text-xs font-semibold text-saffron hover:underline">
                      Booking
                    </Link>
                  )}
                </span>
                <span className="text-xs text-muted">
                  {formatDateTimeIST(x.created_at)} · {x.admin?.full_name ?? x.admin?.email ?? 'admin'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
