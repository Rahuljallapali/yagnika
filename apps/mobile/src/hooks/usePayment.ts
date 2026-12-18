import type { CreatePaymentResponse, Payment, PaymentPurpose, PaymentStatus } from '@yagnika/shared';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';

import { dictionaries } from '@/i18n';
import { getRuntimeLocale } from '@/i18n/runtime';
import { fetchRazorpayEnabled, fetchUpiSettings, type UpiSettings } from '@/lib/api';
import { FunctionsHttpError } from '@supabase/supabase-js';

import { functionErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

export type PayRequest =
  | { purpose: 'PRIEST_ONBOARDING' }
  | { purpose: 'BOOKING_ADVANCE' | 'BOOKING_BALANCE'; bookingId: string }
  | { purpose: 'DAKSHINA_TIP'; bookingId: string; amount: number }
  | { purpose: 'SAMAGRI_ORDER'; orderId: string };

export type PaymentOutcome = 'CAPTURED' | 'DUPLICATE' | 'FAILED' | 'TIMEOUT' | 'CLOSED' | 'ERROR' | 'UPI_SUBMITTED';

export type PaymentPhase =
  | 'idle'
  | 'creating'
  | 'choose'
  | 'upi'
  | 'upiSubmitted'
  | 'checkout'
  | 'confirming'
  | 'captured'
  | 'duplicate'
  | 'failed'
  | 'timeout'
  | 'error';

/** What the UPI screen needs: exact amount and the note (booking / order code). */
export interface PayMeta {
  amount: number;
  note: string;
}

export interface PaymentState {
  phase: PaymentPhase;
  purpose: PaymentPurpose | null;
  amountPaise: number | null;
  paymentId: string | null;
  message: string | null;
  /** true when the browser was closed without reaching the return URL */
  browserDismissed: boolean;
  /** Pay-by-UPI: the request, Yagnika's UPI details and the submitted payment */
  request: PayRequest | null;
  upi: UpiSettings | null;
  meta: PayMeta | null;
  upiPayment: Payment | null;
  /** Razorpay is switched off in Admin → Settings: UPI is the only method (no choice screen) */
  upiOnly: boolean;
}

const IDLE: PaymentState = {
  phase: 'idle',
  purpose: null,
  amountPaise: null,
  paymentId: null,
  message: null,
  browserDismissed: false,
  request: null,
  upi: null,
  meta: null,
  upiPayment: null,
  upiOnly: false,
};

const UPI_PURPOSES: PaymentPurpose[] = ['BOOKING_ADVANCE', 'SAMAGRI_ORDER', 'PRIEST_ONBOARDING', 'DAKSHINA_TIP'];

/** Amount + note for the UPI screen (the server recomputes the amount on submit). */
async function resolveMeta(req: PayRequest, upi: UpiSettings): Promise<PayMeta | null> {
  if (req.purpose === 'PRIEST_ONBOARDING') return { amount: upi.onboardingFee, note: 'Pandit joining fee' };
  if (req.purpose === 'SAMAGRI_ORDER') {
    const { data } = await supabase.from('samagri_orders').select('total_amount, order_code').eq('id', req.orderId).maybeSingle();
    const o = data as { total_amount: number; order_code: string } | null;
    return o ? { amount: o.total_amount, note: o.order_code } : null;
  }
  const { data } = await supabase.from('bookings').select('advance_amount, booking_code').eq('id', req.bookingId).maybeSingle();
  const b = data as { advance_amount: number; booking_code: string } | null;
  if (!b) return null;
  if (req.purpose === 'DAKSHINA_TIP') return { amount: req.amount, note: `Tip ${b.booking_code}` };
  if (req.purpose === 'BOOKING_ADVANCE') return { amount: b.advance_amount, note: b.booking_code };
  return null;
}

type UpiResult = { kind: 'submitted'; payment: Payment } | { kind: 'back' } | { kind: 'closed' };

const POLL_MS = 3000;
const CONFIRM_TIMEOUT_MS = 3 * 60 * 1000;
/** If the shopper closed the browser themselves we still check, but give up sooner. */
const DISMISSED_TIMEOUT_MS = 20 * 1000;

/** The `error` code of a failed Edge Function call, if it sent one. */
async function functionErrorCode(error: unknown): Promise<string | null> {
  if (!(error instanceof FunctionsHttpError)) return null;
  try {
    return ((await (error.context as Response).clone().json()) as { error?: string })?.error ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolves once the `payments` row reaches a terminal status. Only the server changes it: on the
 * signature-checked webhook, or when verify-payment (called here now and then) looks the payment
 * link up with Razorpay. Realtime subscription on that row, with a polling fallback.
 */
function waitForTerminalStatus(paymentId: string, timeoutMs: number, signal: AbortSignal): Promise<PaymentOutcome> {
  return new Promise((resolve) => {
    let settled = false;
    const channel = supabase.channel(`payment:${paymentId}:${Date.now()}`);

    const finish = (outcome: PaymentOutcome) => {
      if (settled) return;
      settled = true;
      clearInterval(poll);
      clearTimeout(deadline);
      void supabase.removeChannel(channel);
      resolve(outcome);
    };

    // FAILED from the row can be an earlier declined try on the same link, while a later try went
    // through: it is final only once verify-payment (which asks Razorpay) also says so.
    let verifyNext = false;
    const apply = (status: PaymentStatus | undefined, surplus?: boolean, fromVerify = false) => {
      if (surplus && (status === 'CAPTURED' || status === 'REFUNDED')) finish('DUPLICATE');
      else if (status === 'CAPTURED') finish('CAPTURED');
      else if (status === 'FAILED') {
        if (fromVerify) finish('FAILED');
        else verifyNext = true;
      }
    };

    let ticks = 0;
    const check = async () => {
      ticks++;
      if (ticks % 3 === 1 || verifyNext) {
        verifyNext = false;
        const { data } = await supabase.functions.invoke<{ status: PaymentStatus; surplus: boolean }>('verify-payment', { body: { payment_id: paymentId } });
        if (data?.status) return apply(data.status, data.surplus, true);
      }
      const { data } = await supabase.from('payments').select('status, surplus').eq('id', paymentId).maybeSingle();
      const row = data as { status: PaymentStatus; surplus: boolean } | null;
      apply(row?.status, row?.surplus);
    };

    channel
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'payments', filter: `id=eq.${paymentId}` }, (payload) => {
        const row = payload.new as { status?: PaymentStatus; surplus?: boolean };
        apply(row.status, row.surplus);
      })
      .subscribe();

    const poll = setInterval(() => void check(), POLL_MS);
    const deadline = setTimeout(() => finish('TIMEOUT'), timeoutMs);
    signal.addEventListener('abort', () => finish('CLOSED'));
    void check();
  });
}

/**
 * Mobile payment flow. With "Pay by UPI" switched on in Admin → Settings the customer first chooses
 * "Pay online (Razorpay)" (default) or "Pay by UPI" (UPI app / QR + UTR, verified by Yagnika).
 * Razorpay: create-payment (Payment Link) → in-app browser → wait for the webhook to mark the
 * payment CAPTURED. The client never marks anything as paid.
 */
export function usePayment() {
  const [state, setState] = useState<PaymentState>(IDLE);
  const abortRef = useRef<AbortController | null>(null);
  const choiceRef = useRef<((m: 'RAZORPAY' | 'UPI' | null) => void) | null>(null);
  const upiRef = useRef<((r: UpiResult) => void) | null>(null);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      choiceRef.current?.(null);
      upiRef.current?.({ kind: 'closed' });
    },
    [],
  );

  const pay = useCallback(async (req: PayRequest): Promise<PaymentOutcome> => {
    abortRef.current?.abort();
    choiceRef.current?.(null);
    upiRef.current?.({ kind: 'closed' });
    const controller = new AbortController();
    abortRef.current = controller;
    haptic.impact();
    setState({ ...IDLE, phase: 'creating', purpose: req.purpose });

    // The UPI switch is always read fresh (and awaited), so the choice is never skipped.
    // With Razorpay switched off the UPI screen opens directly (create-payment refuses Razorpay too).
    if (UPI_PURPOSES.includes(req.purpose)) {
      const [upi, razorpayOn] = await Promise.all([fetchUpiSettings().catch(() => null), fetchRazorpayEnabled().catch(() => true)]);
      const meta = upi ? await resolveMeta(req, upi).catch(() => null) : null;
      if (controller.signal.aborted) return 'CLOSED';
      if (upi && meta && meta.amount > 0) {
        for (;;) {
          const base = { ...IDLE, purpose: req.purpose, request: req, upi, meta, amountPaise: meta.amount * 100, upiOnly: !razorpayOn };
          let method: 'RAZORPAY' | 'UPI' | null = 'UPI';
          if (razorpayOn) {
            setState({ ...base, phase: 'choose' });
            method = await new Promise<'RAZORPAY' | 'UPI' | null>((resolve) => (choiceRef.current = resolve));
            choiceRef.current = null;
          } else setState({ ...base, phase: 'upi' });
          if (method === null || controller.signal.aborted) return 'CLOSED';
          if (method === 'RAZORPAY') break;
          setState((s) => ({ ...s, phase: 'upi' }));
          const result = await new Promise<UpiResult>((resolve) => (upiRef.current = resolve));
          upiRef.current = null;
          if (result.kind === 'closed' || controller.signal.aborted) return 'CLOSED';
          if (result.kind === 'submitted') {
            haptic.success();
            setState((s) => ({ ...s, phase: 'upiSubmitted', upiPayment: result.payment }));
            return 'UPI_SUBMITTED';
          }
          if (!razorpayOn) {
            // nothing to go back to
            setState(IDLE);
            return 'CLOSED';
          }
          // 'back' → choose again
        }
        setState((s) => ({ ...s, phase: 'creating' }));
      }
    }

    const returnUrl = Linking.createURL('payment-complete');
    const body: Record<string, unknown> = { purpose: req.purpose, channel: 'mobile', return_url: returnUrl };
    if (req.purpose === 'SAMAGRI_ORDER') body.order_id = req.orderId;
    else if (req.purpose !== 'PRIEST_ONBOARDING') body.booking_id = req.bookingId;
    if (req.purpose === 'DAKSHINA_TIP') body.amount = req.amount;

    const { data, error } = await supabase.functions.invoke<CreatePaymentResponse>('create-payment', { body });
    if (controller.signal.aborted) return 'CLOSED';
    if (error && (await functionErrorCode(error)) === 'ALREADY_PAID') {
      // An earlier payment for this went through after all (its confirmation had not arrived yet).
      haptic.success();
      setState((s) => ({ ...s, phase: 'captured', message: null }));
      return 'CAPTURED';
    }
    if (error || !data || data.channel !== 'mobile') {
      const message = error ? await functionErrorMessage(error) : dictionaries[getRuntimeLocale()].app.unexpectedPayment;
      haptic.error();
      setState((s) => ({ ...s, phase: 'error', message }));
      return 'ERROR';
    }

    setState((s) => ({ ...s, phase: 'checkout', paymentId: data.payment_id, amountPaise: data.amount_paise }));

    let dismissed = false;
    try {
      const result = await WebBrowser.openAuthSessionAsync(data.short_url, returnUrl);
      dismissed = result.type !== 'success';
    } catch {
      dismissed = true;
    }
    if (controller.signal.aborted) return 'CLOSED';

    setState((s) => ({ ...s, phase: 'confirming', browserDismissed: dismissed }));
    const outcome = await waitForTerminalStatus(
      data.payment_id,
      dismissed ? DISMISSED_TIMEOUT_MS : CONFIRM_TIMEOUT_MS,
      controller.signal,
    );

    const t = dictionaries[getRuntimeLocale()];
    if (outcome === 'CAPTURED') {
      haptic.success();
      setState((s) => ({ ...s, phase: 'captured', message: null }));
    } else if (outcome === 'DUPLICATE') {
      haptic.warning();
      setState((s) => ({ ...s, phase: 'duplicate', message: t.payment.duplicateText }));
    } else if (outcome === 'FAILED') {
      haptic.error();
      setState((s) => ({ ...s, phase: 'failed', message: t.payment.failedText }));
    } else if (outcome === 'TIMEOUT') {
      setState((s) => ({ ...s, phase: 'timeout', message: dismissed ? t.payApp.dismissed : t.payApp.timeout }));
    }
    return outcome;
  }, []);

  const close = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    choiceRef.current?.(null);
    upiRef.current?.({ kind: 'closed' });
    setState(IDLE);
  }, []);

  /** Choice screen → Razorpay or UPI */
  const choose = useCallback((m: 'RAZORPAY' | 'UPI') => choiceRef.current?.(m), []);
  /** UPI screen → back to the choice, or the submitted payment */
  const upiBack = useCallback(() => upiRef.current?.({ kind: 'back' }), []);
  const upiSubmitted = useCallback((payment: Payment) => upiRef.current?.({ kind: 'submitted', payment }), []);

  return {
    state,
    pay,
    close,
    choose,
    upiBack,
    upiSubmitted,
    busy: state.phase === 'creating' || state.phase === 'checkout' || state.phase === 'confirming',
  };
}
