/**
 * razorpay-webhook — the ONLY place a payment becomes CAPTURED.
 *
 * Configure in Razorpay Dashboard → Settings → Webhooks:
 *   URL:    https://<project>.supabase.co/functions/v1/razorpay-webhook
 *   Secret: RAZORPAY_WEBHOOK_SECRET
 *   Events: payment.captured, order.paid, payment_link.paid, payment.failed, refund.processed, refund.failed
 *
 * The X-Razorpay-Signature header (HMAC-SHA256 of the raw body) is verified before anything
 * is read. finalize_payment() is idempotent, so duplicate deliveries are harmless; a payment for
 * something already paid or cancelled is recorded as surplus and refunded automatically (settle.ts).
 */
import { json, requireEnv } from '../_shared/http.ts';
import { adminClient } from '../_shared/supabase.ts';
import { hmacSha256Hex, timingSafeEqual } from '../_shared/razorpay.ts';
import { retryFailedSurplusRefunds, settlePayment } from '../_shared/settle.ts';

interface PaymentEntity {
  id: string;
  order_id?: string | null;
  amount: number;
  status: string;
  notes?: Record<string, string> | [];
}

interface WebhookEvent {
  event: string;
  payload: {
    payment?: { entity: PaymentEntity };
    order?: { entity: { id: string; amount_paid: number; notes?: Record<string, string> | [] } };
    payment_link?: { entity: { id: string; reference_id: string; amount_paid: number; notes?: Record<string, string> | [] } };
    refund?: { entity: { id: string; payment_id: string; amount: number; status: string; notes?: Record<string, string> | [] } };
  };
}

const noteValue = (notes: Record<string, string> | [] | undefined, key: string) =>
  notes && !Array.isArray(notes) ? notes[key] : undefined;

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'METHOD_NOT_ALLOWED' }, 405);

  const raw = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  const expected = await hmacSha256Hex(requireEnv('RAZORPAY_WEBHOOK_SECRET'), raw);
  if (!signature || !timingSafeEqual(expected, signature)) {
    console.warn('[razorpay-webhook] invalid signature');
    return json({ error: 'INVALID_SIGNATURE' }, 400);
  }

  const event = JSON.parse(raw) as WebhookEvent;
  const db = adminClient();

  /**
   * Matches the event to our payments row. The order / link id we created comes first. Notes can be
   * set by the browser (Checkout), so a notes id is used only for a row with no order of its own or
   * the same order: it can never redirect a payment to another order's row.
   */
  async function findPaymentId(opts: { notesId?: string; orderId?: string | null; linkId?: string; referenceId?: string }) {
    const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const byCol = async (col: string, val?: string | null) => {
      if (!val) return null;
      const { data } = await db.from('payments').select('id').eq(col, val).maybeSingle();
      return data?.id ?? null;
    };
    const byId = async (val?: string | null) => {
      if (!val || !UUID.test(val)) return null;
      const { data } = await db.from('payments').select('id, razorpay_order_id, razorpay_payment_link_id').eq('id', val).maybeSingle();
      if (!data) return null;
      if (data.razorpay_order_id && data.razorpay_order_id !== opts.orderId) return null;
      if (opts.linkId && data.razorpay_payment_link_id && data.razorpay_payment_link_id !== opts.linkId) return null;
      return data.id as string;
    };
    return (
      (await byCol('razorpay_order_id', opts.orderId)) ??
      (await byCol('razorpay_payment_link_id', opts.linkId)) ??
      (await byId(opts.referenceId)) ??
      (await byId(opts.notesId))
    );
  }

  try {
    switch (event.event) {
      case 'payment.captured':
      case 'order.paid': {
        const p = event.payload.payment?.entity;
        if (!p || (event.event === 'payment.captured' && p.status !== 'captured')) break;
        const paymentId = await findPaymentId({
          notesId: noteValue(p.notes, 'payment_id') ?? noteValue(event.payload.order?.entity.notes, 'payment_id'),
          orderId: p.order_id ?? event.payload.order?.entity.id,
        });
        if (!paymentId) {
          console.log(`[razorpay-webhook] ${event.event}: no matching payment (likely a payment-link order) — skipped`);
          break;
        }
        await settlePayment(db, paymentId, p.id, p.amount, event);
        await retryFailedSurplusRefunds(db); // new money in the balance: earlier refunds may now go through
        break;
      }
      case 'payment_link.paid': {
        const link = event.payload.payment_link?.entity;
        const p = event.payload.payment?.entity;
        if (!link) break;
        const paymentId = await findPaymentId({
          notesId: noteValue(link.notes, 'payment_id'),
          referenceId: link.reference_id,
          linkId: link.id,
        });
        if (!paymentId) {
          console.warn('[razorpay-webhook] payment_link.paid: unknown link', link.id);
          break;
        }
        await settlePayment(db, paymentId, p?.id ?? null, p?.amount ?? link.amount_paid, event);
        await retryFailedSurplusRefunds(db);
        break;
      }
      case 'refund.processed':
      case 'refund.failed': {
        const r = event.payload.refund?.entity;
        if (!r) break;
        const { data: refundId } = await db.rpc('refund_by_razorpay', {
          p_razorpay_refund_id: r.id,
          p_refund_id: noteValue(r.notes, 'refund_id') ?? null,
        });
        if (!refundId) {
          console.log(`[razorpay-webhook] ${event.event}: refund ${r.id} not created by Yagnika — skipped`);
          break;
        }
        const { error } =
          event.event === 'refund.processed'
            ? await db.rpc('complete_refund', { p_refund_id: refundId, p_razorpay_refund_id: r.id, p_processed: true, p_raw: event })
            : await db.rpc('fail_refund', { p_refund_id: refundId, p_error: 'Razorpay reported the refund as failed', p_raw: event });
        if (error) throw error;
        break;
      }
      case 'payment.failed': {
        const p = event.payload.payment?.entity;
        if (!p) break;
        const paymentId = await findPaymentId({ notesId: noteValue(p.notes, 'payment_id'), orderId: p.order_id });
        if (paymentId) await db.rpc('fail_payment', { p_payment_id: paymentId, p_raw: event });
        break;
      }
      default:
        break;
    }
    return json({ ok: true });
  } catch (e) {
    const message = e instanceof Error ? e.message : JSON.stringify(e);
    // Amount mismatches are permanent — acknowledge so Razorpay stops retrying, but log loudly.
    if (message.includes('AMOUNT_MISMATCH') || message.includes('PAYMENT_NOT_FOUND')) {
      console.error('[razorpay-webhook] rejected event', event.event, message);
      return json({ ok: false, error: message });
    }
    console.error('[razorpay-webhook] processing error', message);
    return json({ error: 'PROCESSING_FAILED' }, 500); // Razorpay will retry
  }
});
