/**
 * booking-sweeper — called by pg_cron every 10 minutes (see 20261230000000_unaccepted_bookings.sql).
 *
 * sweep_unaccepted_bookings() alerts the admins about bookings no Pandit has taken, cancels the ones
 * whose deadline passed and reserves their full refunds; this function then sends those refunds to
 * Razorpay (the key secret lives only here) and settles refunds an earlier run left unsent.
 *
 * No login: anyone may call it, but it only does what the database says is due, at most once every
 * two minutes, and answers with counts only.
 */
import { json } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';
import { issueRefund, reconcileUnsentRefund } from '../_shared/settle.ts';

interface RefundItem {
  refund_id: string;
  razorpay_payment_id: string;
  amount_paise: number;
  booking_id: string;
}

interface SweepResult {
  skipped?: boolean;
  cancelled?: number;
  alerts?: number;
  refunds?: RefundItem[];
  stale?: { refund_id: string; razorpay_payment_id: string }[];
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  try {
    const db = adminClient();
    const { data, error } = await db.rpc('sweep_unaccepted_bookings');
    if (error) throw error;
    const sweep = (data ?? {}) as SweepResult;
    if (sweep.skipped) return json({ ok: true, skipped: true });

    let refunded = 0;
    let failed = 0;
    for (const item of sweep.refunds ?? []) {
      const r = await issueRefund(db, {
        refundId: item.refund_id,
        razorpayPaymentId: item.razorpay_payment_id,
        amountPaise: item.amount_paise,
        notes: { kind: 'BOOKING', entity_id: item.booking_id, reason: 'No Pandit accepted in time' },
      });
      if (r.status === 'FAILED') failed += 1;
      else refunded += 1;
    }
    for (const s of sweep.stale ?? []) {
      await reconcileUnsentRefund(db, { refundId: s.refund_id, razorpayPaymentId: s.razorpay_payment_id }).catch((e) =>
        console.error('[booking-sweeper] unsent refund check failed', s.refund_id, e instanceof Error ? e.message : e),
      );
    }

    const summary = { cancelled: sweep.cancelled ?? 0, alerts: sweep.alerts ?? 0, refunded, refundFailed: failed, unsentChecked: sweep.stale?.length ?? 0 };
    if (summary.cancelled || summary.alerts || refunded || failed || summary.unsentChecked) console.info('[booking-sweeper]', JSON.stringify(summary));
    return json({ ok: true, ...summary });
  } catch (e) {
    console.error('[booking-sweeper]', e instanceof Error ? e.message : e);
    return json({ ok: false, error: 'SWEEP_FAILED' }, 500);
  }
});
