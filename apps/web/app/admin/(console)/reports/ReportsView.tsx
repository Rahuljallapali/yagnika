'use client';

import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Info } from 'lucide-react';
import { formatINR, type BusinessReportRow, type PoojaReportRow } from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { Chart } from '../_ui/Chart';
import { CsvButton } from '../_ui/CsvButton';
import { periodLabel, type ResolvedRange } from '../_ui/range';

type Key = Exclude<keyof BusinessReportRow, 'period'>;

const sum = (rows: BusinessReportRow[], k: Key) => rows.reduce((n, r) => n + (r[k] ?? 0), 0);
const compactINR = (n: number) => (n >= 100000 ? `₹${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`);

const KPIS: { k: Key; label: string; money: boolean; hint?: string; good?: 'up' | 'down' }[] = [
  { k: 'yagnika_earnings', label: 'Yagnika earnings', money: true, hint: 'Fees + Samagri + delivery + joining − discounts', good: 'up' },
  { k: 'bookings_created', label: 'Bookings created', money: false, good: 'up' },
  { k: 'bookings_completed', label: 'Poojas completed', money: false, good: 'up' },
  { k: 'bookings_cancelled', label: 'Cancelled', money: false, good: 'down' },
  { k: 'platform_fees', label: 'Platform fees & commission', money: true, hint: 'Commission on completed poojas (+ any fixed fee)', good: 'up' },
  { k: 'samagri_sales', label: 'Samagri sales', money: true, hint: 'Gross: kits on completed poojas + paid deliveries', good: 'up' },
  { k: 'delivery_fees', label: 'Delivery fees', money: true, good: 'up' },
  { k: 'joining_fees', label: 'Pandit joining fees', money: true, good: 'up' },
  { k: 'discounts', label: 'Discounts given', money: true, hint: 'Offers — borne by Yagnika', good: 'down' },
  { k: 'refunds', label: 'Refunds', money: true, good: 'down' },
  { k: 'dakshina', label: 'Dakshina to Pandits', money: true, hint: 'What Pandits earn (after commission)', good: 'up' },
  { k: 'tips', label: 'Tips to Pandits', money: true, good: 'up' },
  { k: 'collected_online', label: 'Collected online', money: true },
  { k: 'cash_with_pandits', label: 'Cash with Pandits', money: true, hint: 'Collected by Pandits from devotees' },
  { k: 'new_devotees', label: 'New devotees', money: false, good: 'up' },
  { k: 'new_pandits', label: 'New Pandits', money: false, good: 'up' },
];

const PERIOD_COLS: { k: Key; label: string; money: boolean }[] = [
  { k: 'bookings_created', label: 'Created', money: false },
  { k: 'bookings_completed', label: 'Completed', money: false },
  { k: 'bookings_cancelled', label: 'Cancelled', money: false },
  { k: 'platform_fees', label: 'Fees & commission', money: true },
  { k: 'samagri_sales', label: 'Samagri', money: true },
  { k: 'delivery_fees', label: 'Delivery', money: true },
  { k: 'joining_fees', label: 'Joining', money: true },
  { k: 'discounts', label: 'Discounts', money: true },
  { k: 'yagnika_earnings', label: 'Yagnika earnings', money: true },
  { k: 'dakshina', label: 'Dakshina', money: true },
  { k: 'tips', label: 'Tips', money: true },
  { k: 'refunds', label: 'Refunds', money: true },
];

type PoojaSort = 'name' | 'bookings' | 'completed' | 'cancelled' | 'dakshina' | 'yagnika_earnings' | 'avg_rating';

export function ReportsView({ range, rows, previous, poojas }: { range: ResolvedRange; rows: BusinessReportRow[]; previous: BusinessReportRow[]; poojas: PoojaReportRow[] }) {
  const [sort, setSort] = useState<{ k: PoojaSort; dir: 1 | -1 }>({ k: 'bookings', dir: -1 });
  const labels = rows.map((r) => periodLabel(r.period, range.bucket));

  const sortedPoojas = useMemo(() => {
    const list = [...poojas];
    list.sort((a, b) => {
      const av = sort.k === 'name' ? a.name : (a[sort.k] ?? -1);
      const bv = sort.k === 'name' ? b.name : (b[sort.k] ?? -1);
      return (typeof av === 'string' ? av.localeCompare(String(bv)) : Number(av) - Number(bv)) * sort.dir;
    });
    return list;
  }, [poojas, sort]);

  const sortBtn = (k: PoojaSort, label: string, right = true) => (
    <th className={cn('px-4 py-3', right && 'text-right')} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 uppercase" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : k === 'name' ? 1 : -1 }))}>
        {label}
        {sort.k === k ? sort.dir === 1 ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden />}
      </button>
    </th>
  );

  return (
    <div>
      <div className="mt-6 flex gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
        <p>
          <strong>Yagnika earnings</strong> = platform fees &amp; commission (completed poojas) + Samagri sales (kits on completed poojas + paid delivery orders) + delivery
          fees + Pandit joining fees − offer discounts. Samagri is <em>gross</em> sales (purchase cost isn’t tracked). “Dakshina to Pandits” is what the Pandits earn after
          the commission (for new bookings the devotee pays it to them directly); tips also belong to the Pandits.
          Days are IST. Compared with {range.prevFrom === range.prevTo ? range.prevFrom : `${range.prevFrom} – ${range.prevTo}`}.
        </p>
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {KPIS.map((m) => {
          const now = sum(rows, m.k);
          const before = sum(previous, m.k);
          const change = before === 0 ? (now === 0 ? 0 : null) : ((now - before) / before) * 100;
          const better = change === null || change === 0 || !m.good ? null : (change > 0) === (m.good === 'up');
          return (
            <div key={m.k} className={cn('card px-4 py-3', m.k === 'yagnika_earnings' && 'border-saffron/60 bg-orange-50/60')}>
              <dt className="text-xs font-semibold text-muted">{m.label}</dt>
              <dd className="mt-1 font-heading text-xl font-bold text-sandalwood">{m.money ? formatINR(now) : now.toLocaleString('en-IN')}</dd>
              <dd className={cn('text-[11px] font-semibold', better === null ? 'text-muted' : better ? 'text-success' : 'text-danger')}>
                {change === null ? 'new vs previous period' : change === 0 ? 'no change' : `${change > 0 ? '▲' : '▼'} ${Math.abs(change).toFixed(change > -10 && change < 10 ? 1 : 0)}% vs previous`}
              </dd>
              {m.hint && <dd className="text-[11px] text-muted">{m.hint}</dd>}
            </div>
          );
        })}
      </dl>

      <div className="mt-6 grid gap-4 xl:grid-cols-2">
        <Chart
          title="Yagnika earnings by source"
          labels={labels}
          format={compactINR}
          series={[
            { key: 'fees', label: 'Platform fees & commission', color: '#EA580C', kind: 'bar', values: rows.map((r) => r.platform_fees) },
            { key: 'samagri', label: 'Samagri sales', color: '#F59E0B', kind: 'bar', values: rows.map((r) => r.samagri_sales) },
            { key: 'delivery', label: 'Delivery fees', color: '#B45309', kind: 'bar', values: rows.map((r) => r.delivery_fees) },
            { key: 'joining', label: 'Joining fees', color: '#0F766E', kind: 'bar', values: rows.map((r) => r.joining_fees) },
            { key: 'discounts', label: 'Discounts given (−)', color: '#991B1B', kind: 'line', dashed: true, values: rows.map((r) => r.discounts) },
          ]}
        />
        <Chart
          title="Bookings created vs completed"
          labels={labels}
          format={(n) => String(Math.round(n))}
          series={[
            { key: 'created', label: 'Created', color: '#F59E0B', kind: 'bar', values: rows.map((r) => r.bookings_created) },
            { key: 'completed', label: 'Completed', color: '#15803D', kind: 'line', values: rows.map((r) => r.bookings_completed) },
            { key: 'cancelled', label: 'Cancelled', color: '#78716C', kind: 'line', dashed: true, values: rows.map((r) => r.bookings_cancelled) },
          ]}
        />
      </div>

      <section aria-labelledby="per-h" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="per-h" className="text-xl font-bold">
            By {range.bucket}
          </h2>
          <CsvButton
            filename={`yagnika-report-${range.from}-to-${range.to}-${range.bucket}.csv`}
            header={['Period start', ...PERIOD_COLS.map((c) => c.label), 'Online collected', 'Cash with Pandits', 'Samagri orders', 'New devotees', 'New Pandits']}
            rows={rows.map((r) => [r.period, ...PERIOD_COLS.map((c) => r[c.k]), r.collected_online, r.cash_with_pandits, r.samagri_orders, r.new_devotees, r.new_pandits])}
          />
        </div>
        <div className="card mt-3 max-h-[32rem] overflow-auto">
          <table className="w-full min-w-[1100px] text-left text-sm">
            <thead className="sticky top-0 bg-sand text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Period</th>
                {PERIOD_COLS.map((c) => (
                  <th key={c.k} className={cn('px-3 py-3 text-right', c.k === 'yagnika_earnings' && 'text-saffron-dark')}>
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map((r, i) => (
                <tr key={r.period} className="hover:bg-sand/30">
                  <td className="px-4 py-2 whitespace-nowrap">{labels[i]}</td>
                  {PERIOD_COLS.map((c) => (
                    <td key={c.k} className={cn('px-3 py-2 text-right', c.k === 'yagnika_earnings' && 'font-semibold text-sandalwood', r[c.k] === 0 && 'text-muted')}>
                      {c.money ? formatINR(r[c.k]) : r[c.k]}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0 bg-sand/90 font-semibold">
              <tr>
                <td className="px-4 py-2">Total</td>
                {PERIOD_COLS.map((c) => (
                  <td key={c.k} className="px-3 py-2 text-right">
                    {c.money ? formatINR(sum(rows, c.k)) : sum(rows, c.k)}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      <section aria-labelledby="pj-h" className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="pj-h" className="text-xl font-bold">
            Poojas
          </h2>
          <CsvButton
            filename={`yagnika-poojas-${range.from}-to-${range.to}.csv`}
            header={['Pooja', 'Slug', 'Active', 'Bookings', 'Completed', 'Cancelled', 'Dakshina', 'Yagnika earnings', 'Avg rating', 'Reviews']}
            rows={sortedPoojas.map((p) => [p.name, p.slug, p.is_active ? 'yes' : 'no', p.bookings, p.completed, p.cancelled, p.dakshina, p.yagnika_earnings, p.avg_rating ?? '', p.reviews])}
          />
        </div>
        <p className="mt-1 text-xs text-muted">Bookings created in the range; earnings and Dakshina from poojas completed in the range.</p>
        <div className="card mt-3 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                {sortBtn('name', 'Pooja', false)}
                {sortBtn('bookings', 'Bookings')}
                {sortBtn('completed', 'Completed')}
                {sortBtn('cancelled', 'Cancelled')}
                {sortBtn('dakshina', 'Dakshina')}
                {sortBtn('yagnika_earnings', 'Yagnika earnings')}
                {sortBtn('avg_rating', 'Rating')}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sortedPoojas.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-muted">
                    No poojas.
                  </td>
                </tr>
              )}
              {sortedPoojas.map((p) => (
                <tr key={p.pooja_id} className={cn('hover:bg-sand/30', !p.is_active && 'text-muted')}>
                  <td className="px-4 py-2">
                    <span className="font-semibold text-sandalwood">{p.name}</span>
                    {!p.is_active && <span className="ml-1.5 text-xs">(inactive)</span>}
                  </td>
                  <td className="px-4 py-2 text-right">{p.bookings}</td>
                  <td className="px-4 py-2 text-right">{p.completed}</td>
                  <td className="px-4 py-2 text-right">{p.cancelled}</td>
                  <td className="px-4 py-2 text-right">{formatINR(p.dakshina)}</td>
                  <td className="px-4 py-2 text-right font-semibold">{formatINR(p.yagnika_earnings)}</td>
                  <td className="px-4 py-2 text-right">{p.avg_rating ? `★ ${Number(p.avg_rating).toFixed(1)} (${p.reviews})` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
