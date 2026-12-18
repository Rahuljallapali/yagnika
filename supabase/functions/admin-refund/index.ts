/**
 * admin-refund — Admin issues a refund through Razorpay.
 *
 * Body: { kind: "BOOKING" | "ORDER" | "ONBOARDING", id: uuid, amount?: number (₹), reason?: string }
 *   BOOKING    — a cancelled booking: amount defaults to what the cancellation policy says is due
 *   ORDER      — a cancelled delivery order (defaults to the amount due), or a paid / delivered order
 *                for damaged, wrong or missing items (amount required)
 *   ONBOARDING — a Pandit's joining fee while the application is pending (withdrawn) or rejected
 *   SURPLUS    — id is a payment that was not counted (paid twice / after cancelling) whose
 *                automatic refund failed: tries that refund again
 *
 * prepare_refund() validates the policy and reserves the amount on the Razorpay payments; this
 * function then asks Razorpay to refund each part and records the result. The final status arrives
 * through the refund.processed / refund.failed webhooks.
 */
import { corsHeaders, json, HttpError } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';
import { refundPayment } from '../_shared/razorpay.ts';
import { refundSurplus } from '../_shared/settle.ts';

interface Body {
  kind: 'BOOKING' | 'ORDER' | 'ONBOARDING' | 'SURPLUS';
  id: string;
  amount?: number;
  reason?: string;
}

interface PreparedItem {
  refund_id: string;
  razorpay_payment_id: string;
  amount_paise: number;
}

/** Reads a claim from a JWT that auth.getUser() has already verified. */
function jwtClaim(jwt: string, claim: string): unknown {
  try {
    const part = jwt.split('.')[1] ?? '';
    const b64 = part.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(part.length / 4) * 4, '=');
    return (JSON.parse(atob(b64)) as Record<string, unknown>)[claim];
  } catch {
    return undefined;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  try {
    const db = adminClient();
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: auth, error: authErr } = await db.auth.getUser(jwt);
    if (authErr || !auth.user) throw new HttpError(401, 'NOT_AUTHENTICATED');
    const { data: profile } = await db.from('profiles').select('role').eq('id', auth.user.id).single();
    if (profile?.role !== 'ADMIN') throw new HttpError(403, 'FORBIDDEN');
    // Admin powers need the authenticator step (aal2), same rule as public.is_admin()
    const { data: settings } = await db.from('platform_settings').select('admin_mfa_required').eq('id', 1).single();
    if (settings?.admin_mfa_required !== false && jwtClaim(jwt, 'aal') !== 'aal2') throw new HttpError(403, 'MFA_REQUIRED');

    const body = (await req.json()) as Body;
    if (!body || !['BOOKING', 'ORDER', 'ONBOARDING', 'SURPLUS'].includes(body.kind) || !UUID.test(body.id ?? '')) {
      throw new HttpError(400, 'INVALID_REQUEST');
    }

    if (body.kind === 'SURPLUS') {
      const { data: pay } = await db.from('payments').select('surplus, status, refunded_paise, amount_paise').eq('id', body.id).maybeSingle();
      if (!pay?.surplus || pay.status !== 'CAPTURED' || pay.refunded_paise > 0) throw new HttpError(409, 'INVALID_STATUS');
      await refundSurplus(db, body.id);
      const { data: last } = await db.from('refunds').select('id, status, error').eq('payment_id', body.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
      const failed = !last || last.status === 'FAILED';
      const refunds = [{ refund_id: last?.id ?? '', amount: pay.amount_paise / 100, status: last?.status ?? 'FAILED', ...(last?.error ? { error: last.error as string } : {}) }];
      return json({ ok: !failed, amount: pay.amount_paise / 100, refunds }, failed ? 502 : 200);
    }
    const amount = body.amount == null ? null : Math.floor(Number(body.amount));
    if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) throw new HttpError(400, 'INVALID_REFUND');

    const { data: prepared, error: prepErr } = await db.rpc('prepare_refund', {
      p_kind: body.kind,
      p_id: body.id,
      p_amount: amount,
      p_reason: (body.reason ?? '').slice(0, 300),
      p_admin: auth.user.id,
    });
    if (prepErr) {
      const code = ['INVALID_REFUND', 'REFUND_NOT_ONLINE', 'INVALID_STATUS', 'BOOKING_NOT_FOUND', 'ORDER_NOT_FOUND', 'FORBIDDEN'].find((c) =>
        prepErr.message.includes(c),
      );
      throw new HttpError(code ? 409 : 500, code ?? 'REFUND_FAILED');
    }

    const items = (prepared as { items: PreparedItem[]; amount: number }).items;
    const results: Array<{ refund_id: string; amount: number; status: string; error?: string }> = [];

    for (const item of items) {
      try {
        const r = await refundPayment({
          razorpayPaymentId: item.razorpay_payment_id,
          amountPaise: item.amount_paise,
          notes: { refund_id: item.refund_id, kind: body.kind, entity_id: body.id },
        });
        if (r.status === 'failed') {
          await db.rpc('fail_refund', { p_refund_id: item.refund_id, p_error: 'Razorpay returned failed', p_raw: r });
          results.push({ refund_id: item.refund_id, amount: item.amount_paise / 100, status: 'FAILED' });
        } else {
          await db.rpc('complete_refund', {
            p_refund_id: item.refund_id,
            p_razorpay_refund_id: r.id,
            p_processed: r.status === 'processed',
            p_raw: r,
          });
          results.push({ refund_id: item.refund_id, amount: item.amount_paise / 100, status: r.status === 'processed' ? 'PROCESSED' : 'PENDING' });
        }
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        await db.rpc('fail_refund', { p_refund_id: item.refund_id, p_error: message, p_raw: null });
        results.push({ refund_id: item.refund_id, amount: item.amount_paise / 100, status: 'FAILED', error: message });
      }
    }

    const failed = results.filter((r) => r.status === 'FAILED');
    return json({ ok: failed.length === 0, amount: (prepared as { amount: number }).amount, refunds: results }, failed.length ? 502 : 200);
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.code }, e.status);
    console.error('[admin-refund]', e);
    return json({ error: 'REFUND_FAILED' }, 500);
  }
});
