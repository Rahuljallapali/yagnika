/**
 * verify-payment — the app / website asks "is my payment through?" after Razorpay closes.
 *
 * Looks the payment's order (web) or payment link (app) up with Razorpay, using our secret key, and
 * settles it exactly as the webhook would. So a payment is confirmed even if the webhook is slow or
 * missed, and nothing the caller sends is trusted: only the payment id, checked against its owner.
 */
import { corsHeaders, json, HttpError } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';
import { findCaptured, refundSurplus, settlePayment, type PaymentRow } from '../_shared/settle.ts';

const COLUMNS = 'id, user_id, method, status, surplus, amount_paise, razorpay_order_id, razorpay_payment_link_id, razorpay_payment_id, created_at';
/** Older payments are left to the webhook (the order / link has long expired). */
const MAX_AGE_MS = 2 * 24 * 3_600_000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);
  try {
    const db = adminClient();
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authErr } = await db.auth.getUser(jwt);
    if (authErr || !auth.user) throw new HttpError(401, 'NOT_AUTHENTICATED');

    const body = (await req.json().catch(() => null)) as { payment_id?: string } | null;
    const paymentId = body?.payment_id;
    if (!paymentId || !/^[0-9a-f-]{36}$/i.test(paymentId)) throw new HttpError(400, 'INVALID_REQUEST');

    const { data } = await db.from('payments').select(COLUMNS).eq('id', paymentId).maybeSingle();
    const p = data as (PaymentRow & { user_id: string; method: string; created_at: string }) | null;
    if (!p || p.user_id !== auth.user.id) throw new HttpError(404, 'PAYMENT_NOT_FOUND');

    let row: PaymentRow = p;
    if (p.method === 'RAZORPAY' && (p.status === 'CREATED' || p.status === 'FAILED') && Date.now() - Date.parse(p.created_at) < MAX_AGE_MS) {
      const hit = await findCaptured(p);
      if (hit) row = await settlePayment(db, p.id, hit.razorpayPaymentId, hit.amountPaise, hit.raw);
    } else if (p.surplus && p.status === 'CAPTURED') {
      await refundSurplus(db, p.id); // a refund that did not start earlier
    }
    return json({ status: row.status, surplus: row.surplus });
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error('[verify-payment]', e);
    return json({ error: 'VERIFY_FAILED' }, 500);
  }
});
