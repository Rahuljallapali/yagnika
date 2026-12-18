/**
 * Settling payments — shared by razorpay-webhook, verify-payment and create-payment.
 *
 * Only Razorpay's own word marks a payment paid: a signature-checked webhook, or a lookup of the
 * order / payment link through the Razorpay API with our secret key. A payment that turns out to be
 * for something already paid or cancelled (`surplus`) is refunded automatically.
 */
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { fetchOrderPayments, fetchPaymentLink, refundPayment } from './razorpay.ts';

export interface PaymentRow {
  id: string;
  status: 'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED';
  surplus: boolean;
  amount_paise: number;
  razorpay_order_id: string | null;
  razorpay_payment_link_id: string | null;
  razorpay_payment_id: string | null;
}

export interface CapturedAtRazorpay {
  razorpayPaymentId: string;
  amountPaise: number;
  raw: unknown;
}

/** Asks Razorpay whether this payment's order / link has a captured payment. */
export async function findCaptured(p: Pick<PaymentRow, 'razorpay_order_id' | 'razorpay_payment_link_id'>): Promise<CapturedAtRazorpay | null> {
  if (p.razorpay_order_id) {
    const { items } = await fetchOrderPayments(p.razorpay_order_id);
    const hit = (items ?? []).find((x) => x.status === 'captured');
    if (hit) return { razorpayPaymentId: hit.id, amountPaise: hit.amount, raw: { source: 'verify', order_id: p.razorpay_order_id, payment: hit } };
  }
  if (p.razorpay_payment_link_id) {
    const link = await fetchPaymentLink(p.razorpay_payment_link_id);
    const hit = link.status === 'paid' ? (link.payments ?? []).find((x) => x.status === 'captured') : undefined;
    if (hit) return { razorpayPaymentId: hit.payment_id, amountPaise: hit.amount, raw: { source: 'verify', payment_link_id: link.id, payment: hit } };
  }
  return null;
}

/** Refunds a surplus Razorpay payment (once; a failure is recorded on the refund for the admin). */
export async function refundSurplus(db: SupabaseClient, paymentId: string): Promise<void> {
  const { data: refundId, error } = await db.rpc('begin_surplus_refund', { p_payment_id: paymentId });
  if (error) throw error;
  if (!refundId) return;
  const { data: pay } = await db.from('payments').select('razorpay_payment_id, amount_paise').eq('id', paymentId).single();
  try {
    const r = await refundPayment({
      razorpayPaymentId: pay!.razorpay_payment_id,
      amountPaise: pay!.amount_paise,
      notes: { refund_id: String(refundId), reason: 'Paid twice or after cancelling' },
    });
    await db.rpc('complete_refund', { p_refund_id: refundId, p_razorpay_refund_id: r.id, p_processed: r.status === 'processed', p_raw: r });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[settle] automatic refund failed', paymentId, message);
    await db.rpc('fail_refund', { p_refund_id: refundId, p_error: message, p_raw: null });
  }
}

/**
 * Retries automatic refunds that failed earlier (usually because the Razorpay balance was too low).
 * Called when new money arrives (a captured payment), and from the admin Transactions page.
 */
export async function retryFailedSurplusRefunds(db: SupabaseClient, limit = 5): Promise<void> {
  const { data } = await db
    .from('payments')
    .select('id')
    .eq('surplus', true)
    .eq('status', 'CAPTURED')
    .eq('method', 'RAZORPAY')
    .eq('refunded_paise', 0)
    .not('razorpay_payment_id', 'is', null)
    .order('captured_at', { ascending: true })
    .limit(limit);
  for (const { id } of (data ?? []) as { id: string }[]) {
    await refundSurplus(db, id).catch((e) => console.error('[settle] refund retry failed', id, e instanceof Error ? e.message : e));
  }
}

/** Marks a payment captured (idempotent) and refunds it if it turned out to be surplus. */
export async function settlePayment(
  db: SupabaseClient,
  paymentId: string,
  razorpayPaymentId: string | null,
  amountPaise: number,
  raw: unknown,
): Promise<PaymentRow> {
  const { data, error } = await db.rpc('finalize_payment', {
    p_payment_id: paymentId,
    p_razorpay_payment_id: razorpayPaymentId,
    p_amount_paise: amountPaise,
    p_raw: raw,
  });
  if (error) throw error;
  const row = data as PaymentRow;
  if (row?.surplus && row.status === 'CAPTURED') await refundSurplus(db, row.id);
  return row;
}
