import type { Metadata } from 'next';
import { formatINR, isActiveBooking, todayIST, type Payment } from '@yagnika/shared';
import { requireActivePriest } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import { SectionHeading } from '@/components/brand/Ornament';
import { BookingListItem, type BookingWithPooja } from '@/components/booking/BookingListItem';
import { EmptyState } from '@/components/ui/Feedback';
import { LiveBookingsRefresher } from '@/components/booking/LiveBookingsRefresher';
import Link from 'next/link';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.jobs };
}

export default async function PriestJobsPage() {
  const { supabase, priest } = await requireActivePriest('/priest/jobs');
  const { t } = await getI18n();
  const P = t.priest;
  const S = P.stats;
  const [{ data, error }, { data: payments }] = await Promise.all([
    supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`).eq('priest_id', priest.id).order('scheduled_start', { ascending: false }).limit(200),
    supabase.from('payments').select('*').eq('status', 'CAPTURED').neq('purpose', 'PRIEST_ONBOARDING'),
  ]);
  if (error) throw new Error(`Could not load your jobs: ${error.message}`);
  const jobs = (data ?? []) as BookingWithPooja[];
  const myBookingIds = new Set(jobs.map((j) => j.id));
  const myPayments = ((payments ?? []) as Payment[]).filter((p) => p.booking_id && myBookingIds.has(p.booking_id));

  const active = jobs.filter((j) => isActiveBooking(j.status)).sort((a, b) => a.scheduled_start.localeCompare(b.scheduled_start));
  const completed = jobs.filter((j) => j.status === 'COMPLETED');
  const others = jobs.filter((j) => !isActiveBooking(j.status));

  const dakshina = completed.reduce((n, j) => n + j.dakshina_amount, 0);
  const kits = completed.reduce((n, j) => n + j.samagri_amount, 0);
  const tips = jobs.reduce((n, j) => n + j.tip_amount, 0);
  const cash = myPayments.filter((p) => p.method === 'CASH').reduce((n, p) => n + p.amount_paise / 100, 0);
  const online = myPayments.filter((p) => p.method === 'RAZORPAY' || p.method === 'UPI_MANUAL').reduce((n, p) => n + p.amount_paise / 100, 0);
  const startOfMonth = new Date(`${todayIST().slice(0, 7)}-01T00:00:00+05:30`).toISOString();
  const thisMonth = completed.filter((j) => (j.completed_at ?? '') >= startOfMonth).reduce((n, j) => n + j.dakshina_amount + j.samagri_amount + j.tip_amount, 0);

  const stats = [
    { label: S.completed, value: String(completed.length) },
    { label: S.dakshina, value: formatINR(dakshina) },
    { label: S.kits, value: formatINR(kits) },
    { label: S.tips, value: formatINR(tips) },
    { label: S.month, value: formatINR(thisMonth) },
    { label: S.cash, value: formatINR(cash) },
    { label: S.online, value: formatINR(online) },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <LiveBookingsRefresher filter={`priest_id=eq.${priest.id}`} />
      <SectionHeading as="h1" eyebrow={P.jobsEyebrow} title={P.jobsTitle} />

      <section aria-labelledby="earn-h" className="mt-6">
        <h2 id="earn-h" className="sr-only">
          {P.earnings}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {stats.map((s) => (
            <div key={s.label} className="card px-4 py-3">
              <dt className="text-xs font-semibold text-muted">{s.label}</dt>
              <dd className="mt-1 font-heading text-lg font-bold text-sandalwood">{s.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-2 text-xs text-muted">{t.commission.earningsNote}</p>
      </section>

      <section aria-labelledby="act-h" className="mt-10">
        <h2 id="act-h" className="text-xl font-bold">
          {P.activeJobs}
        </h2>
        {active.length === 0 ? (
          <div className="mt-4">
            <EmptyState
              title={P.noActiveTitle}
              action={
                <Link href="/priest" className="btn-primary">
                  {P.openRadar}
                </Link>
              }
            >
              {P.noActiveText}
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {active.map((b) => (
              <BookingListItem key={b.id} booking={b} href={`/priest/jobs/${b.id}`} audience="priest" />
            ))}
          </ul>
        )}
      </section>

      {others.length > 0 && (
        <section aria-labelledby="past-h" className="mt-10">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="past-h" className="text-xl font-bold">
              {P.history}
            </h2>
            <Link href="/priest/history" className="btn-ghost btn-sm">
              {t.priestHistory.link} →
            </Link>
          </div>
          <ul className="mt-4 space-y-3">
            {others.slice(0, 5).map((b) => (
              <BookingListItem key={b.id} booking={b} href={`/priest/jobs/${b.id}`} audience="priest" />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
