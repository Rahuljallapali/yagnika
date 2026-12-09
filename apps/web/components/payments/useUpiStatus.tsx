'use client';

import { useEffect, useState } from 'react';
import { Clock3, XCircle } from 'lucide-react';
import { formatINR, type Payment, type PaymentPurpose } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert } from '@/components/ui/Feedback';

type Target = { purpose: PaymentPurpose; bookingId?: string; orderId?: string; userId?: string };

/**
 * The latest manual-UPI payment for a booking / order / Pandit fee, kept live (Realtime + a refresh
 * key). `pending` = submitted and waiting for Yagnika; `rejected` = the latest attempt was refused.
 */
export function useUpiStatus(target: Target, refreshKey?: unknown) {
  const [latest, setLatest] = useState<Payment | null>(null);
  const { purpose, bookingId, orderId, userId } = target;

  useEffect(() => {
    const supabase = createClient();
    let live = true;
    const load = () => {
      let q = supabase.from('payments').select('*').eq('method', 'UPI_MANUAL').eq('purpose', purpose).order('created_at', { ascending: false }).limit(1);
      if (bookingId) q = q.eq('booking_id', bookingId);
      if (orderId) q = q.eq('samagri_order_id', orderId);
      if (userId) q = q.eq('user_id', userId);
      void q.then(({ data }) => {
        if (live) setLatest(((data ?? [])[0] as Payment | undefined) ?? null);
      });
    };
    load();
    const filter = bookingId ? `booking_id=eq.${bookingId}` : orderId ? `samagri_order_id=eq.${orderId}` : userId ? `user_id=eq.${userId}` : undefined;
    const channel = supabase
      .channel(`upi-${purpose}-${bookingId ?? orderId ?? userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments', ...(filter ? { filter } : {}) }, () => load())
      .subscribe();
    return () => {
      live = false;
      void supabase.removeChannel(channel);
    };
  }, [purpose, bookingId, orderId, userId, refreshKey]);

  return {
    latest,
    pending: latest?.status === 'CREATED' && !!latest.utr,
    rejected: latest?.status === 'FAILED' ? latest : null,
  };
}

/** "Being verified" / "Rejected" note for a manual UPI payment. */
export function UpiStatusNote({ status, kind, className }: { status: ReturnType<typeof useUpiStatus>; kind: 'booking' | 'order' | 'fee' | 'tip'; className?: string }) {
  const { t, fmt } = useI18n();
  const U = t.upi;
  const p = status.latest;
  if (!p) return null;
  if (status.pending) {
    const text = { booking: U.verifyingBooking, order: U.verifyingOrder, fee: U.verifyingFee, tip: U.verifyingTip }[kind];
    return (
      <Alert tone="info" title={U.submittedTitle} className={className}>
        <span className="inline-flex items-start gap-1.5" data-testid="upi-verifying">
          <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {fmt(text, { amount: formatINR(p.amount_paise / 100), utr: p.utr ?? '' })}
        </span>
      </Alert>
    );
  }
  if (status.rejected) {
    return (
      <Alert tone="error" className={className}>
        <span className="inline-flex items-start gap-1.5" data-testid="upi-rejected">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden /> {fmt(U.rejected, { reason: status.rejected.review_note ?? '—' })}
        </span>
      </Alert>
    );
  }
  return null;
}
