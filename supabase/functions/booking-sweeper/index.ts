/**
 * booking-sweeper — called by pg_cron every 10 minutes (see 20261230000000_unaccepted_bookings.sql).
 *
 * sweep_unaccepted_bookings() alerts the admins about bookings no Pandit has taken and cancels the
 * ones whose deadline passed (their refunds wait for an admin to approve them). This function also
 * settles refunds an earlier admin-refund call left unsent (the Razorpay key secret lives only here),
 * flags bookings still not completed 3 hours after the pooja (sweep_overdue_bookings), and tells
 * devotees who asked to be notified once a Pandit serves their place (sweep_pandit_waitlist).
 *
 * No login: anyone may call it, but it only does what the database says is due, at most once every
 * two minutes, and answers with counts only.
 */
import { json } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';
import { reconcileUnsentRefund } from '../_shared/settle.ts';

interface SweepResult {
  skipped?: boolean;
  cancelled?: number;
  alerts?: number;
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
    const { data: overdue, error: oErr } = await db.rpc('sweep_overdue_bookings');
    if (oErr) throw oErr;
    const { data: waitlist, error: wErr } = await db.rpc('sweep_pandit_waitlist');
    if (wErr) throw wErr;

    for (const s of sweep.stale ?? []) {
      await reconcileUnsentRefund(db, { refundId: s.refund_id, razorpayPaymentId: s.razorpay_payment_id }).catch((e) =>
        console.error('[booking-sweeper] unsent refund check failed', s.refund_id, e instanceof Error ? e.message : e),
      );
    }

    const summary = { cancelled: sweep.cancelled ?? 0, alerts: sweep.alerts ?? 0, overdue: Number(overdue ?? 0), waitlistTold: Number(waitlist ?? 0), unsentChecked: sweep.stale?.length ?? 0 };
    if (summary.cancelled || summary.alerts || summary.overdue || summary.waitlistTold || summary.unsentChecked) console.info('[booking-sweeper]', JSON.stringify(summary));
    return json({ ok: true, ...summary });
  } catch (e) {
    console.error('[booking-sweeper]', e instanceof Error ? e.message : e);
    return json({ ok: false, error: 'SWEEP_FAILED' }, 500);
  }
});
