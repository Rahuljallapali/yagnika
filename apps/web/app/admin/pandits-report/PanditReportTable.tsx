'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import { formatDateTimeIST, formatINR, VERIFICATION_LABEL, type PriestReportRow } from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { StatusBadge } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';
import { CsvButton } from '../_ui/CsvButton';

type SortKey = 'full_name' | 'accepted' | 'completed' | 'cancelled' | 'declined_or_released' | 'dakshina' | 'tips' | 'cash_collected' | 'paid_out' | 'rating_avg' | 'last_completed_at' | 'balance';

const COLS: { k: SortKey; label: string; money?: boolean }[] = [
  { k: 'accepted', label: 'Accepted' },
  { k: 'completed', label: 'Done' },
  { k: 'cancelled', label: 'Cancelled' },
  { k: 'declined_or_released', label: 'Declined / released' },
  { k: 'dakshina', label: 'Dakshina', money: true },
  { k: 'tips', label: 'Tips', money: true },
  { k: 'cash_collected', label: 'Cash collected', money: true },
  { k: 'paid_out', label: 'Paid out', money: true },
];

export function PanditReportTable({ rows, from, to }: { rows: PriestReportRow[]; from: string; to: string }) {
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'completed', dir: -1 });

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = rows.filter((r) => !t || `${r.full_name} ${r.base_city}`.toLowerCase().includes(t));
    return list.sort((a, b) => {
      const av = a[sort.k];
      const bv = b[sort.k];
      if (typeof av === 'string' || typeof bv === 'string') return String(av ?? '').localeCompare(String(bv ?? '')) * sort.dir;
      return ((Number(av) || 0) - (Number(bv) || 0)) * sort.dir;
    });
  }, [rows, q, sort]);

  const total = (k: SortKey) => shown.reduce((n, r) => n + (Number(r[k]) || 0), 0);

  const head = (k: SortKey, label: string, right = true) => (
    <th className={cn('px-3 py-3', right && 'text-right')} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button type="button" className="inline-flex items-center gap-1 uppercase" onClick={() => setSort((s) => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : k === 'full_name' ? 1 : -1 }))}>
        {label}
        {sort.k === k ? sort.dir === 1 ? <ArrowUp className="h-3 w-3" aria-hidden /> : <ArrowDown className="h-3 w-3" aria-hidden /> : <ArrowUpDown className="h-3 w-3 opacity-50" aria-hidden />}
      </button>
    </th>
  );

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <label htmlFor="pr-q" className="sr-only">
            Search Pandits
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="pr-q" className="input pl-10" placeholder="Search name or city" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <CsvButton
          filename={`yagnika-pandits-${from}-to-${to}.csv`}
          header={['Pandit', 'City', 'Status', 'Fee paid', 'Joined', ...COLS.map((c) => c.label), 'Received from Pandit', 'Rating', 'Reviews', 'Last pooja', 'All-time balance']}
          rows={shown.map((r) => [
            r.full_name,
            r.base_city,
            VERIFICATION_LABEL[r.verification_status],
            r.is_verified_paid ? 'yes' : 'no',
            r.joined_at.slice(0, 10),
            ...COLS.map((c) => r[c.k] as number),
            r.received,
            r.rating_avg,
            r.rating_count,
            r.last_completed_at ? r.last_completed_at.slice(0, 10) : '',
            r.balance,
          ])}
        />
      </div>
      <div className="card mt-3 overflow-x-auto">
        <table className="w-full min-w-[1200px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              {head('full_name', 'Pandit', false)}
              {COLS.map((c) => head(c.k, c.label))}
              {head('rating_avg', 'Rating')}
              {head('last_completed_at', 'Last pooja')}
              {head('balance', 'Balance')}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {shown.length === 0 && (
              <tr>
                <td colSpan={12} className="px-4 py-6 text-center text-muted">
                  No Pandits match.
                </td>
              </tr>
            )}
            {shown.map((r) => (
              <tr key={r.priest_id} className="hover:bg-sand/30">
                <td className="px-3 py-2">
                  <Link href={`/admin/pandits/${r.priest_id}`} className="flex items-center gap-2.5">
                    <PriestAvatar name={r.full_name} url={r.avatar_url} size={34} />
                    <span className="min-w-0">
                      <span className="block font-semibold text-sandalwood hover:text-saffron hover:underline">{r.full_name}</span>
                      <span className="flex items-center gap-1.5 text-xs text-muted">
                        {r.base_city}
                        {r.verification_status !== 'APPROVED' && (
                          <StatusBadge tone={r.verification_status === 'SUSPENDED' || r.verification_status === 'REJECTED' ? 'cancelled' : 'waiting'}>{VERIFICATION_LABEL[r.verification_status]}</StatusBadge>
                        )}
                      </span>
                    </span>
                  </Link>
                </td>
                {COLS.map((c) => (
                  <td key={c.k} className={cn('px-3 py-2 text-right', !r[c.k] && 'text-muted')}>
                    {c.money ? formatINR(r[c.k] as number) : (r[c.k] as number)}
                  </td>
                ))}
                <td className="px-3 py-2 text-right">{r.rating_count ? `★ ${Number(r.rating_avg).toFixed(1)} (${r.rating_count})` : '—'}</td>
                <td className="px-3 py-2 text-right text-xs whitespace-nowrap">{r.last_completed_at ? formatDateTimeIST(r.last_completed_at) : '—'}</td>
                <td className={cn('px-3 py-2 text-right font-semibold', r.balance > 0 ? 'text-success' : r.balance < 0 ? 'text-danger' : 'text-muted')}>
                  {r.balance < 0 ? `− ${formatINR(-r.balance)}` : formatINR(r.balance)}
                </td>
              </tr>
            ))}
          </tbody>
          {shown.length > 1 && (
            <tfoot className="bg-sand/70 font-semibold">
              <tr>
                <td className="px-3 py-2">Total ({shown.length})</td>
                {COLS.map((c) => (
                  <td key={c.k} className="px-3 py-2 text-right">
                    {c.money ? formatINR(total(c.k)) : total(c.k)}
                  </td>
                ))}
                <td colSpan={2} />
                <td className="px-3 py-2 text-right">{formatINR(total('balance'))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
