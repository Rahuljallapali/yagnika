'use client';

import { useEffect, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { formatINR, type Refund } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';

/**
 * Refund progress for a cancelled booking / order (devotees can read their own `refunds` rows).
 * Before anything is issued it shows the amount that will be refunded (`expected`).
 */
export function RefundStatus({ bookingId, orderId, expected, refreshKey, className }: { bookingId?: string; orderId?: string; expected: number; refreshKey?: string; className?: string }) {
  const { locale, t, fmt } = useI18n();
  const R = t.refunds;
  const [rows, setRows] = useState<Refund[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const q = createClient().from('refunds').select('*').order('created_at');
    (bookingId ? q.eq('booking_id', bookingId) : q.eq('samagri_order_id', orderId ?? '')).then(({ data }) => {
      if (!cancelled) setRows((data ?? []) as Refund[]);
    });
    return () => {
      cancelled = true;
    };
  }, [bookingId, orderId, refreshKey]);

  if (rows === null) return null;
  const live = rows.filter((r) => r.status !== 'FAILED');
  const failedOnly = rows.length > 0 && live.length === 0;
  if (live.length === 0 && expected <= 0) return null;

  return (
    <div className={cn('rounded-xl bg-sand/60 px-3 py-2.5 text-xs text-sandalwood', className)} role="status">
      <p className="flex items-center gap-1.5 font-semibold">
        <RotateCcw className="h-3.5 w-3.5 text-saffron" aria-hidden /> {R.title}
      </p>
      {live.length === 0 ? (
        <p className="mt-0.5">{failedOnly ? fmt(R.retrying, { amount: formatINR(expected) }) : fmt(R.willProcess, { amount: formatINR(expected) })}</p>
      ) : (
        <ul className="mt-0.5 space-y-0.5">
          {live.map((r) => (
            <li key={r.id}>
              {r.status === 'PENDING'
                ? fmt(R.pending, { amount: formatINR(r.amount) })
                : r.status === 'PROCESSED'
                  ? fmt(R.processed, { amount: formatINR(r.amount), date: formatDateL(r.processed_at ?? r.created_at, locale) })
                  : fmt(R.manual, { amount: formatINR(r.amount) })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
