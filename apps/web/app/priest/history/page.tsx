import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { MapPin, Search, Star } from 'lucide-react';
import { BOOKING_STATUS_META_I18N, formatINR, localized, todayIST, type Payment, type Review, type Translations } from '@yagnika/shared';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL, formatDateTimeL, istMonthKey, istPeriodRange, monthNameL, monthYearL } from '@/lib/i18n/format';
import { priestStage, priestStagePath } from '@/lib/roles';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import { SectionHeading } from '@/components/brand/Ornament';
import { EmptyState, Stars, StatusBadge } from '@/components/ui/Feedback';
import { PageLinks } from '@/components/ui/PageLinks';
import { PoojaImage } from '@/components/media/PoojaImage';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.history };
}

const PAGE_SIZE = 20;
type Tab = 'completed' | 'cancelled' | 'all' | 'reviews';
type SP = { tab?: string; year?: string; month?: string; pooja?: string; q?: string; page?: string };

export default async function PriestHistoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireRole(['PRIEST'], '/priest/history');
  const stage = priestStage(await getMyPriest());
  if (stage !== 'ACTIVE' && stage !== 'SUSPENDED') redirect(priestStagePath(stage));
  const [{ locale, t, fmt, plural }, poojas] = await Promise.all([getI18n(), getActivePoojas()]);
  const P = t.priestHistory;
  const H = t.history;
  const tab: Tab = sp.tab === 'cancelled' || sp.tab === 'all' || sp.tab === 'reviews' ? sp.tab : 'completed';
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const year = /^\d{4}$/.test(sp.year ?? '') ? Number(sp.year) : null;
  const month = year && /^(1[0-2]|[1-9])$/.test(sp.month ?? '') ? Number(sp.month) : null;
  const period = year ? istPeriodRange(year, month) : null;
  const poojaId = poojas.find((p) => p.slug === sp.pooja)?.id ?? null;
  const q = (sp.q ?? '').trim().replace(/[%,()*\\"]/g, ' ').slice(0, 40);
  const thisYear = Number(todayIST().slice(0, 4));

  let rows: BookingWithPooja[] = [];
  let reviews: (Review & { bookings: { booking_code: string; poojas: { name: string; translations?: Translations | null } | null } | null })[] = [];
  let total = 0;
  const cashBy = new Map<string, number>();
  const reviewBy = new Map<string, Review>();
  const months: { key: string; n: number; dakshina: number; tips: number }[] = [];

  if (tab === 'reviews') {
    const { data, error, count } = await supabase
      .from('reviews')
      .select('*, bookings(booking_code, poojas(name, translations))', { count: 'exact' })
      .eq('priest_id', user.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load your reviews: ${error.message}`);
    reviews = (data ?? []) as typeof reviews;
    total = count ?? 0;
  } else {
    let list = supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`, { count: 'exact' }).eq('priest_id', user.id);
    let totals = supabase.from('bookings').select('scheduled_start, status, dakshina_amount, tip_amount').eq('priest_id', user.id);
    if (tab === 'completed') {
      list = list.eq('status', 'COMPLETED');
      totals = totals.eq('status', 'COMPLETED');
    }
    if (tab === 'cancelled') {
      list = list.eq('status', 'CANCELLED');
      totals = totals.eq('status', 'CANCELLED');
    }
    if (period) {
      list = list.gte('scheduled_start', period[0]).lt('scheduled_start', period[1]);
      totals = totals.gte('scheduled_start', period[0]).lt('scheduled_start', period[1]);
    }
    if (poojaId) {
      list = list.eq('pooja_id', poojaId);
      totals = totals.eq('pooja_id', poojaId);
    }
    if (q) {
      list = list.ilike('booking_code', `%${q}%`);
      totals = totals.ilike('booking_code', `%${q}%`);
    }
    const [{ data, error, count }, { data: sums }] = await Promise.all([
      list.order('scheduled_start', { ascending: false }).range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1),
      totals.limit(10000),
    ]);
    if (error) throw new Error(`Could not load your history: ${error.message}`);
    // Never the devotee's discount: the Pandit's figures are Dakshina and tips only.
    rows = ((data ?? []) as BookingWithPooja[]).map((b) => ({ ...b, discount_amount: 0, coupon_code: null, offer_id: null }));
    total = count ?? 0;
    const m = new Map<string, { n: number; dakshina: number; tips: number }>();
    for (const b of (sums ?? []) as { scheduled_start: string; status: string; dakshina_amount: number; tip_amount: number }[]) {
      if (b.status !== 'COMPLETED') continue;
      const k = istMonthKey(b.scheduled_start);
      const cur = m.get(k) ?? { n: 0, dakshina: 0, tips: 0 };
      cur.n += 1;
      cur.dakshina += b.dakshina_amount;
      cur.tips += b.tip_amount;
      m.set(k, cur);
    }
    for (const [key, v] of [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]))) months.push({ key, ...v });
    const ids = rows.map((b) => b.id);
    if (ids.length) {
      const [{ data: pays }, { data: revs }] = await Promise.all([
        supabase.from('payments').select('booking_id, amount_paise, method, status').in('booking_id', ids).eq('method', 'CASH').eq('status', 'CAPTURED'),
        supabase.from('reviews').select('*').in('booking_id', ids).eq('is_hidden', false),
      ]);
      for (const p of (pays ?? []) as Pick<Payment, 'booking_id' | 'amount_paise'>[]) if (p.booking_id) cashBy.set(p.booking_id, (cashBy.get(p.booking_id) ?? 0) + p.amount_paise / 100);
      for (const r of (revs ?? []) as Review[]) reviewBy.set(r.booking_id, r);
    }
  }

  const tabHref = (v: Tab) => {
    const p = new URLSearchParams();
    if (v !== 'completed') p.set('tab', v);
    if (v !== 'reviews') for (const k of ['year', 'month', 'pooja', 'q'] as const) if (sp[k]) p.set(k, sp[k]!);
    const s = p.toString();
    return s ? `/priest/history?${s}` : '/priest/history';
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={P.eyebrow} title={P.title} subtitle={P.subtitle} />

      <nav aria-label={P.title} className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['completed', P.tabCompleted],
            ['cancelled', P.tabCancelled],
            ['all', P.tabAll],
            ['reviews', P.tabReviews],
          ] as const
        ).map(([v, l]) => (
          <Link key={v} href={tabHref(v)} className="chip shrink-0 text-xs" data-active={tab === v} aria-current={tab === v ? 'page' : undefined}>
            {v === 'reviews' && <Star className="h-3.5 w-3.5" aria-hidden />} {l}
          </Link>
        ))}
      </nav>

      {tab !== 'reviews' && (
        <form method="get" className="card mt-3 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end">
          {tab !== 'completed' && <input type="hidden" name="tab" value={tab} />}
          <div>
            <label htmlFor="ph-q" className="label">
              {H.search}
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input id="ph-q" name="q" defaultValue={sp.q ?? ''} className="input pl-10" placeholder="YG-…" />
            </div>
          </div>
          <div>
            <label htmlFor="ph-y" className="label">
              {H.year}
            </label>
            <select id="ph-y" name="year" defaultValue={sp.year ?? ''} className="input">
              <option value="">{H.any}</option>
              {[0, 1, 2, 3].map((d) => (
                <option key={d} value={thisYear - d}>
                  {thisYear - d}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ph-m" className="label">
              {H.month}
            </label>
            <select id="ph-m" name="month" defaultValue={sp.month ?? ''} className="input">
              <option value="">{H.any}</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i} value={i + 1}>
                  {monthNameL(i, locale)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="ph-p" className="label">
              {H.pooja}
            </label>
            <select id="ph-p" name="pooja" defaultValue={sp.pooja ?? ''} className="input max-w-48">
              <option value="">{H.any}</option>
              {poojas.map((p) => (
                <option key={p.id} value={p.slug}>
                  {localized(p, 'name', locale)}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn-primary">
            {H.apply}
          </button>
        </form>
      )}

      {tab !== 'reviews' && months.length > 0 && (
        <section aria-labelledby="ph-months" className="mt-5">
          <h2 id="ph-months" className="text-xs font-bold tracking-widest text-gold-deep uppercase">
            {P.monthTotals}
          </h2>
          <ul className="scrollbar-none mt-2 flex gap-2 overflow-x-auto pb-1">
            {months.slice(0, 12).map((m) => (
              <li key={m.key} className="card shrink-0 px-3 py-2 text-xs">
                <p className="font-semibold text-sandalwood">{monthYearL(m.key, locale)}</p>
                <p className="text-muted">{plural(m.n, P.monthRow, { dakshina: formatINR(m.dakshina), tips: formatINR(m.tips) })}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'reviews' ? (
        reviews.length === 0 ? (
          <div className="mt-6">
            <EmptyState title={P.reviewsEmpty} />
          </div>
        ) : (
          <ul className="mt-5 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="card px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-2">
                    <Stars value={r.rating} />
                    <span className="font-semibold text-sandalwood">{r.reviewer_name}</span>
                  </span>
                  <span className="text-xs text-muted">{formatDateL(r.created_at, locale)}</span>
                </div>
                {r.comment && <p className="mt-1.5 text-sm text-ink">{r.comment}</p>}
                {r.bookings && (
                  <p className="mt-1 text-xs text-muted">
                    {fmt(P.forBooking, {
                      pooja: r.bookings.poojas ? localized(r.bookings.poojas, 'name', locale) : t.history.retiredPooja,
                      code: r.bookings.booking_code,
                    })}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )
      ) : rows.length === 0 ? (
        <div className="mt-6">
          <EmptyState title={period || poojaId || q ? H.emptyFiltered : H.empty} />
        </div>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map((b) => {
            const meta = BOOKING_STATUS_META_I18N[locale][b.status];
            const review = reviewBy.get(b.id);
            const cash = cashBy.get(b.id) ?? 0;
            return (
              <li key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
                <PoojaImage
                  pooja={{ slug: b.poojas?.slug ?? b.id, deity: b.poojas?.deity ?? '', image_url: b.poojas?.image_url }}
                  alt=""
                  ratio="square"
                  rounded="2xl"
                  className="h-14 w-14 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/priest/jobs/${b.id}`} className="font-heading font-bold text-sandalwood hover:text-vermilion">
                      {b.poojas ? localized(b.poojas, 'name', locale) : t.history.retiredPooja}
                    </Link>
                    <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                  </div>
                  <p className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-sandalwood-soft">
                    <span>{formatDateTimeL(b.scheduled_start, locale)}</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5" aria-hidden /> {b.locality}, {b.city}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    {b.booking_code}
                    {review ? (
                      <span className="ml-2 inline-flex items-center gap-1 align-middle">
                        <Stars value={review.rating} />
                        {review.comment && <span className="line-clamp-1 max-w-64 italic">“{review.comment}”</span>}
                      </span>
                    ) : (
                      b.status === 'COMPLETED' && <span className="ml-2">· {P.noReview}</span>
                    )}
                  </p>
                </div>
                <dl className="grid grid-cols-3 gap-3 text-right text-xs sm:w-72">
                  <div>
                    <dt className="text-muted">{P.dakshina}</dt>
                    <dd className="font-semibold text-sandalwood">{formatINR(b.dakshina_amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{P.tip}</dt>
                    <dd className="font-semibold text-success">{b.tip_amount ? formatINR(b.tip_amount) : '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-muted">{P.cash}</dt>
                    <dd className="font-semibold">{cash ? formatINR(cash) : '—'}</dd>
                  </div>
                </dl>
              </li>
            );
          })}
        </ul>
      )}

      <PageLinks basePath="/priest/history" params={sp} page={page} pageSize={PAGE_SIZE} total={total} labels={{ prev: H.prev, next: H.next, showing: H.showing }} />
    </div>
  );
}
