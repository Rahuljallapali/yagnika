import { requireEnv } from './http.ts';

const API = 'https://api.razorpay.com/v1';

function authHeader(): string {
  return 'Basic ' + btoa(`${requireEnv('RAZORPAY_KEY_ID')}:${requireEnv('RAZORPAY_KEY_SECRET')}`);
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: authHeader() } });
  const data = await res.json();
  if (!res.ok) throw new Error(`Razorpay ${path} failed: ${data?.error?.description ?? res.statusText}`);
  return data as T;
}

async function call<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { Authorization: authHeader(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(`Razorpay ${path} failed: ${data?.error?.description ?? res.statusText}`);
  }
  return data as T;
}

export interface RazorpayOrder {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayPaymentLink {
  id: string;
  short_url: string;
  amount: number;
  reference_id: string;
  status: string;
}

export function createOrder(input: { amountPaise: number; receipt: string; notes: Record<string, string> }) {
  return call<RazorpayOrder>('/orders', {
    amount: input.amountPaise,
    currency: 'INR',
    receipt: input.receipt.slice(0, 40),
    notes: input.notes,
  });
}

export function createPaymentLink(input: {
  amountPaise: number;
  referenceId: string;
  description: string;
  customer: { name?: string; email?: string; contact?: string };
  callbackUrl?: string;
  notes: Record<string, string>;
}) {
  const expireBy = Math.floor(Date.now() / 1000) + 30 * 60;
  return call<RazorpayPaymentLink>('/payment_links', {
    amount: input.amountPaise,
    currency: 'INR',
    accept_partial: false,
    reference_id: input.referenceId.slice(0, 40),
    description: input.description.slice(0, 2048),
    customer: Object.fromEntries(Object.entries(input.customer).filter(([, v]) => !!v)),
    notify: { sms: false, email: false },
    reminder_enable: false,
    expire_by: expireBy,
    notes: input.notes,
    ...(input.callbackUrl ? { callback_url: input.callbackUrl, callback_method: 'get' } : {}),
  });
}

/** A payment as Razorpay reports it (only the fields Yagnika reads). */
export interface RazorpayPayment {
  id: string;
  amount: number;
  status: 'created' | 'authorized' | 'captured' | 'refunded' | 'failed';
  order_id?: string | null;
}

export interface RazorpayPaymentLinkDetails extends RazorpayPaymentLink {
  expire_by?: number;
  payments?: { payment_id: string; amount: number; status: string }[] | null;
}

export const fetchOrderPayments = (orderId: string) =>
  get<{ items: RazorpayPayment[] }>(`/orders/${encodeURIComponent(orderId)}/payments`);

export const fetchPaymentLink = (linkId: string) => get<RazorpayPaymentLinkDetails>(`/payment_links/${encodeURIComponent(linkId)}`);

/** Stops a link from being paid any more (it is being replaced by a newer one). */
export const cancelPaymentLink = (linkId: string) => call<RazorpayPaymentLink>(`/payment_links/${encodeURIComponent(linkId)}/cancel`, {});

export interface RazorpayRefund {
  id: string;
  payment_id: string;
  amount: number;
  status: 'pending' | 'processed' | 'failed';
}

export interface RazorpayRefundDetails extends RazorpayRefund {
  notes?: Record<string, string> | [];
}

/** Refunds Razorpay has made on a payment (to find one after an unclear error). */
export const fetchPaymentRefunds = (paymentId: string) =>
  get<{ items: RazorpayRefundDetails[] }>(`/payments/${encodeURIComponent(paymentId)}/refunds`);

/** Money Razorpay holds for us (not yet paid out to the bank) plus prepaid refund credits, in paise. */
export async function fetchRefundableBalance(): Promise<number> {
  const b = await get<{ balance?: number; refund_credits?: number }>('/balance');
  return (b.balance ?? 0) + (b.refund_credits ?? 0);
}

/**
 * Refund part or all of a captured payment back to the original method ("normal" speed, 5–7 working days).
 * Razorpay pays refunds from the balance it holds for us; when that is too low it answers only
 * "invalid request sent", so that case is reported in plain words.
 */
export async function refundPayment(input: { razorpayPaymentId: string; amountPaise: number; notes: Record<string, string> }) {
  try {
    return await call<RazorpayRefund>(`/payments/${encodeURIComponent(input.razorpayPaymentId)}/refund`, {
      amount: input.amountPaise,
      speed: 'normal',
      notes: input.notes,
    });
  } catch (e) {
    const available = await fetchRefundableBalance().catch(() => null);
    if (available !== null && available < input.amountPaise) {
      throw new Error(
        `Razorpay balance too low: ₹${(available / 100).toFixed(2)} available for a ₹${(input.amountPaise / 100).toFixed(2)} refund. ` +
          'Add refund credits in Razorpay, or retry after new payments come in.',
      );
    }
    throw e;
  }
}

const encoder = new TextEncoder();

export async function hmacSha256Hex(secret: string, payload: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(payload));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
