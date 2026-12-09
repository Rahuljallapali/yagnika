import { paymentSplit } from '@/lib/payment-split';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Package, Receipt, RotateCcw, Search, Star } from 'lucide-react';
import {
  BOOKING_STATUS_META_I18N,
  formatINR,
  localized,
  PAYMENT_STATUS_LABEL_I18N,
  todayIST,
  type PriestPublic,
  type SamagriOrder,
  type Translations,
} from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDateTimeL, istPeriodRange, monthNameL } from '@/lib/i18n/format';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/brand/Ornament';
import { EmptyState, StatusBadge } from '@/components/ui/Feedback';
import { PageLinks } from '@/components/ui/PageLinks';
import { PoojaImage } from '@/components/media/PoojaImage';
import { PriestAvatar } from '@/components/priest/PriestCard';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.history };
}

const PAGE_SIZE = 20;
type Tab = 'all' | 'completed' | 'cancelled' | 'orders';
type SP = { tab?: string; year?: string; month?: string; pooja?: string; q?: string; page?: string };
type OrderRow = SamagriOrder & { poojas: { name: string; slug: string; deity: string; image_url: string | null; translations?: Translations | null } | null; samagri_order_items: { qty: number }[] };

const clean = (s: string | undefined) => (s ?? '').trim().replace(/[%,()*\\"]/g, ' ').slice(0, 60);

export default async function UserHistoryPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], '/user/history');
  const [{ locale, t, fmt, plural }, poojas] = await Promise.all([getI18n(), getActivePoojas()]);
  const H = t.history;
  const tab: Tab = sp.tab === 'completed' || sp.tab === 'cancelled' || sp.tab === 'orders' ? sp.tab : 'all';
  const page = Math.max(1, Math.floor(Number(sp.page)) || 1);
  const year = /^\d{4}$/.test(sp.year ?? '') ? Number(sp.year) : null;
  const month = year && /^(1[0-2]|[1-9])$/.test(sp.month ?? '') ? Number(sp.month) : null;
  const period = year ? istPeriodRange(year, month) : null;
  const poojaId = poojas.find((p) => p.slug === sp.pooja)?.id ?? null;
  const q = clean(sp.q);
  const nameMatches = q ? poojas.filter((p) => `${p.name} ${localized(p, 'name', locale)}`.toLowerCase().includes(q.toLowerCase())).map((p) => p.id) : [];

  // Totals over everything (not just this page).
  const [{ data: allBookings }, { data: paidOrders }] = await Promise.all([
    supabase.from('bookings').select('status, amount_paid, tip_amount, refunded_at').eq('user_id', user.id).limit(10000),
    supabase.from('samagri_orders').select('total_amount, refunded_at').eq('user_id', user.id).eq('fulfilment', 'DELIVERY').eq('payment_status', 'PAID').limit(10000),
  ]);
  const ab = (allBookings ?? []) as { status: string; amount_paid: number; tip_amount: number; refunded_at: string | null }[];
  const done = ab.filter((b) => b.status === 'COMPLETED').length;
  const spent =
    ab.filter((b) => !b.refunded_at).reduce((n, b) => n + b.amount_paid, 0) +
    ((paidOrders ?? []) as { total_amount: number; refunded_at: string | null }[]).filter((o) => !o.refunded_at).reduce((n, o) => n + o.total_amount, 0);
  const tips = ab.reduce((n, b) => n + b.tip_amount, 0);

  let bookings: BookingWithPooja[] = [];
  let orders: OrderRow[] = [];
  let total = 0;
  let priests = new Map<string, PriestPublic>();
  let ratings = new Map<string, number>();
  const refundBy = new Map<string, { amount: number; pending: boolean }>();

  if (tab === 'orders') {
    let query = supabase
      .from('samagri_orders')
      .select('*, poojas(name, slug, deity, image_url, translations), samagri_order_items(qty)', { count: 'exact' })
      .eq('user_id', user.id)
      .eq('fulfilment', 'DELIVERY')
      .order('created_at', { ascending: false });
    if (period) query = query.gte('created_at', period[0]).lt('created_at', period[1]);
    if (poojaId) query = query.eq('pooja_id', poojaId);
    if (q) query = query.or([`order_code.ilike.%${q}%`, ...(nameMatches.length ? [`pooja_id.in.(${nameMatches.join(',')})`] : [])].join(','));
    const { data, error, count } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load your orders: ${error.message}`);
    orders = (data ?? []) as OrderRow[];
    total = count ?? 0;
  } else {
    let query = supabase.from('bookings').select(`*, ${POOJA_REF_EMBED}`, { count: 'exact' }).eq('user_id', user.id).order('scheduled_start', { ascending: false });
    if (tab === 'completed') query = query.eq('status', 'COMPLETED');
    if (tab === 'cancelled') query = query.eq('status', 'CANCELLED');
    if (period) query = query.gte('scheduled_start', period[0]).lt('scheduled_start', period[1]);
    if (poojaId) query = query.eq('pooja_id', poojaId);
    if (q) query = query.or([`booking_code.ilike.%${q}%`, ...(nameMatches.length ? [`pooja_id.in.(${nameMatches.join(',')})`] : [])].join(','));
    const { data, error, count } = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (error) throw new Error(`Could not load your bookings: ${error.message}`);
    bookings = (data ?? []) as BookingWithPooja[];
    total = count ?? 0;
    const priestIds = [...new Set(bookings.map((b) => b.priest_id).filter((x): x is string => !!x))];
    const ids = bookings.map((b) => b.id);
    const [{ data: ps }, { data: rs }, { data: rf }] = await Promise.all([
      priestIds.length ? supabase.from('priest_directory').select('*').in('id', priestIds) : Promise.resolve({ data: [] }),
      ids.length ? supabase.from('reviews').select('booking_id, rating').in('booking_id', ids) : Promise.resolve({ data: [] }),
      ids.length ? supabase.from('refunds').select('booking_id, amount, status').in('booking_id', ids).neq('status', 'FAILED') : Promise.resolve({ data: [] }),
    ]);
    for (const r of (rf ?? []) as { booking_id: string; amount: number; status: string }[]) {
      const cur = refundBy.get(r.booking_id) ?? { amount: 0, pending: false };
      refundBy.set(r.booking_id, { amount: cur.amount + r.amount, pending: cur.pending || r.status === 'PENDING' });
    }
    priests = new Map(((ps ?? []) as PriestPublic[]).map((p) => [p.id, p]));
    ratings = new Map(((rs ?? []) as { booking_id: string; rating: number }[]).map((r) => [r.booking_id, r.rating]));
  }

  const activeSlugs = new Set(poojas.map((p) => p.slug));
  const tabHref = (v: Tab) => {
    const p = new URLSearchParams();
    if (v !== 'all') p.set('tab', v);
    for (const k of ['year', 'month', 'pooja', 'q'] as const) if (sp[k]) p.set(k, sp[k]!);
    const s = p.toString();
    return s ? `/user/history?${s}` : '/user/history';
  };
  const thisYear = Number(todayIST().slice(0, 4));
  const filtered = !!(period || poojaId || q);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={H.eyebrow} title={H.title} subtitle={H.subtitle} />

      <dl className="mt-6 grid grid-cols-3 gap-3">
        {(
          [
            [H.poojasDone, String(done)],
            [H.totalSpent, formatINR(spent)],
            [H.tipsGiven, formatINR(tips)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="card px-4 py-3">
            <dt className="text-xs font-semibold text-muted">{k}</dt>
            <dd className="mt-1 font-heading text-lg font-bold text-sandalwood sm:text-xl">{v}</dd>
          </div>
        ))}
      </dl>

      <nav aria-label={H.title} className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1">
        {(
          [
            ['all', H.tabAll],
            ['completed', H.tabCompleted],
            ['cancelled', H.tabCancelled],
            ['orders', H.tabOrders],
          ] as const
        ).map(([v, l]) => (
          <Link key={v} href={tabHref(v)} className="chip shrink-0 text-xs" data-active={tab === v} aria-current={tab === v ? 'page' : undefined}>
            {v === 'orders' && <Package className="h-3.5 w-3.5" aria-hidden />} {l}
          </Link>
        ))}
      </nav>

      <form method="get" className="card mt-3 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto_auto] sm:items-end">
        {tab !== 'all' && <input type="hidden" name="tab" value={tab} />}
        <div>
          <label htmlFor="h-q" className="label">
            {H.search}
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input id="h-q" name="q" defaultValue={sp.q ?? ''} className="input pl-10" placeholder={H.searchPlaceholder} />
          </div>
        </div>
        <div>
          <label htmlFor="h-y" className="label">
            {H.year}
          </label>
          <select id="h-y" name="year" defaultValue={sp.year ?? ''} className="input">
            <option value="">{H.any}</option>
            {[0, 1, 2, 3].map((d) => (
              <option key={d} value={thisYear - d}>
                {thisYear - d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="h-m" className="label">
            {H.month}
          </label>
          <select id="h-m" name="month" defaultValue={sp.month ?? ''} className="input">
            <option value="">{H.any}</option>
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i + 1}>
                {monthNameL(i, locale)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="h-p" className="label">
            {H.pooja}
          </label>
          <select id="h-p" name="pooja" defaultValue={sp.pooja ?? ''} className="input max-w-48">
            <option value="">{H.any}</option>
            {poojas.map((p) => (
              <option key={p.id} value={p.slug}>
                {localized(p, 'name', locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            {H.apply}
          </button>
          {filtered && (
            <Link href={tab === 'all' ? '/user/history' : `/user/history?tab=${tab}`} className="btn-ghost">
              {H.reset}
            </Link>
          )}
        </div>
      </form>

      {(tab === 'orders' ? orders.length : bookings.length) === 0 ? (
        <div className="mt-6">
          <EmptyState
            title={filtered ? H.emptyFiltered : H.empty}
            action={
              <Link href="/poojas" className="btn-primary">
                {t.dashboard.explore}
              </Link>
            }
          />
        </div>
      ) : tab === 'orders' ? (
        <ul className="mt-5 space-y-3">
          {orders.map((o) => {
            const count = o.samagri_order_items.reduce((n, i) => n + i.qty, 0);
            return (
              <li key={o.id} className="card flex flex-wrap items-center gap-4 p-4">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-sand text-saffron">
                  <Package className="h-7 w-7" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/user/orders/${o.id}`} className="font-heading font-bold text-sandalwood hover:text-vermilion">
                      {o.poojas ? fmt(t.orders.samagriDot, { name: localized(o.poojas, 'name', locale) }) : t.orders.samagriOrder}
                    </Link>
                    <OrderStatusBadge status={o.status} />
                  </div>
                  <p className="mt-0.5 text-sm text-sandalwood-soft">
                    {o.order_code} · {plural(count, t.common.items)} · {formatDateTimeL(o.created_at, locale)}
                  </p>
                  <p className="text-xs text-muted">
                    {fmt(H.totalLine, { amount: formatINR(o.total_amount) })} · {o.payment_status === 'PAID' ? t.orders.paid : PAYMENT_STATUS_LABEL_I18N[locale][o.payment_status]}
                    {o.discount_amount > 0 && <span className="ml-1 text-success">· {fmt(H.saved, { amount: formatINR(o.discount_amount) })}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {o.payment_status === 'PAID' && (
                    <Link href={`/user/orders/${o.id}/receipt`} className="btn-ghost btn-sm">
                      <Receipt className="h-4 w-4" aria-hidden /> {H.receipt}
                    </Link>
                  )}
                  {o.poojas && activeSlugs.has(o.poojas.slug) && (
                    <Link href={`/poojas/${o.poojas.slug}`} className="btn-outline btn-sm">
                      <RotateCcw className="h-4 w-4" aria-hidden /> {H.bookAgain}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <ul className="mt-5 space-y-3">
          {bookings.map((b) => {
            const meta = BOOKING_STATUS_META_I18N[locale][b.status];
            const priest = b.priest_id ? priests.get(b.priest_id) : undefined;
            const rating = ratings.get(b.id);
            const name = b.poojas ? localized(b.poojas, 'name', locale) : t.history.retiredPooja;
            return (
              <li key={b.id} className="card flex flex-wrap items-center gap-4 p-4">
                <PoojaImage
                  pooja={{ slug: b.poojas?.slug ?? b.id, deity: b.poojas?.deity ?? '', image_url: b.poojas?.image_url }}
                  alt=""
                  ratio="square"
                  rounded="2xl"
                  className="h-16 w-16 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/user/bookings/${b.id}`} className="font-heading font-bold text-sandalwood hover:text-vermilion">
                      {name}
                    </Link>
                    <StatusBadge tone={meta.tone}>{meta.label}</StatusBadge>
                  </div>
                  <p className="mt-0.5 text-sm text-sandalwood-soft">
                    {formatDateTimeL(b.scheduled_start, locale)} · {b.locality}, {b.city}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      {priest ? <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={20} /> : null}
                      {priest?.full_name ?? (b.priest_id ? t.tracker.panditji : H.noPandit)}
                    </span>
                    {(() => {
                      const s = paymentSplit(b);
                      return s.commission ? (
                        <span>
                          {b.booking_code} · {s.onlinePaid ? t.commission.paidOnline : t.commission.dueOnline} {formatINR(s.online)}
                          {b.status !== 'CANCELLED' && s.direct > 0 && (
                            <>
                              {' · '}
                              <span className={s.directSettled ? 'text-success' : undefined}>
                                {s.directSettled ? t.commission.toPanditSettled : t.commission.toPandit} {formatINR(s.direct)}
                              </span>
                            </>
                          )}
                        </span>
                      ) : (
                        <span>
                          {b.booking_code} · {fmt(H.paidLine, { amount: formatINR(b.amount_paid) })} / {formatINR(b.total_amount)} · {PAYMENT_STATUS_LABEL_I18N[locale][b.payment_status]}
                        </span>
                      );
                    })()}
                    {b.discount_amount > 0 && <span className="text-success">{fmt(H.saved, { amount: formatINR(b.discount_amount) })}</span>}
                    {b.tip_amount > 0 && <span>{t.tracker.tip} {formatINR(b.tip_amount)}</span>}
                    {refundBy.has(b.id) && (
                      <span className="text-success">
                        {refundBy.get(b.id)!.pending
                          ? fmt(t.refunds.pending, { amount: formatINR(refundBy.get(b.id)!.amount) }).split(' — ')[0]
                          : fmt(t.refunds.manual, { amount: formatINR(refundBy.get(b.id)!.amount) })}
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {b.status === 'COMPLETED' &&
                    (rating ? (
                      <span className="badge bg-sand text-gold-deep">
                        <Star className="h-3 w-3 fill-gold text-gold" aria-hidden /> {fmt(H.reviewed, { stars: rating })}
                      </span>
                    ) : (
                      <Link href={`/user/bookings/${b.id}#review`} className="btn-primary btn-sm">
                        <Star className="h-4 w-4" aria-hidden /> {H.review}
                      </Link>
                    ))}
                  <Link href={`/user/bookings/${b.id}/receipt`} className={cn('btn-ghost btn-sm')}>
                    <Receipt className="h-4 w-4" aria-hidden /> {H.receipt}
                  </Link>
                  {b.poojas && activeSlugs.has(b.poojas.slug) && (
                    <Link href={`/user/book/${b.poojas.slug}`} className="btn-outline btn-sm">
                      <RotateCcw className="h-4 w-4" aria-hidden /> {H.bookAgain}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <PageLinks basePath="/user/history" params={sp} page={page} pageSize={PAGE_SIZE} total={total} labels={{ prev: H.prev, next: H.next, showing: H.showing }} />
    </div>
  );
}
