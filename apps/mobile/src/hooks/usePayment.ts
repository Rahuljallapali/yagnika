import type { CreatePaymentResponse, PaymentPurpose, PaymentStatus } from '@yagnika/shared';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';

import { functionErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';

export type PayRequest =
  | { purpose: 'PRIEST_ONBOARDING' }
  | { purpose: 'BOOKING_ADVANCE' | 'BOOKING_BALANCE'; bookingId: string }
  | { purpose: 'DAKSHINA_TIP'; bookingId: string; amount: number };

export type PaymentOutcome = 'CAPTURED' | 'FAILED' | 'TIMEOUT' | 'CLOSED' | 'ERROR';

export type PaymentPhase = 'idle' | 'creating' | 'checkout' | 'confirming' | 'captured' | 'failed' | 'timeout' | 'error';

export interface PaymentState {
  phase: PaymentPhase;
  purpose: PaymentPurpose | null;
  amountPaise: number | null;
  paymentId: string | null;
  message: string | null;
  /** true when the browser was closed without reaching the return URL */
  browserDismissed: boolean;
}

const IDLE: PaymentState = {
  phase: 'idle',
  purpose: null,
  amountPaise: null,
  paymentId: null,
  message: null,
  browserDismissed: false,
};

const POLL_MS = 3000;
const CONFIRM_TIMEOUT_MS = 3 * 60 * 1000;
/** If the shopper closed the browser themselves we still check, but give up sooner. */
const DISMISSED_TIMEOUT_MS = 30 * 1000;

/**
 * Resolves once the webhook-driven `payments` row reaches a terminal status. Uses a realtime
 * subscription on that row with a polling fallback (realtime can miss events on flaky networks).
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

    const apply = (status: PaymentStatus | undefined) => {
      if (status === 'CAPTURED') finish('CAPTURED');
      else if (status === 'FAILED') finish('FAILED');
    };

    const check = async () => {
      const { data } = await supabase.from('payments').select('status').eq('id', paymentId).maybeSingle();
      apply((data as { status: PaymentStatus } | null)?.status);
    };

    channel
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'payments', filter: `id=eq.${paymentId}` }, (payload) => {
        apply((payload.new as { status?: PaymentStatus }).status);
      })
      .subscribe();

    const poll = setInterval(() => void check(), POLL_MS);
    const deadline = setTimeout(() => finish('TIMEOUT'), timeoutMs);
    signal.addEventListener('abort', () => finish('CLOSED'));
    void check();
  });
}

/**
 * Mobile payment flow: create-payment (Razorpay Payment Link) → in-app browser → wait for the
 * webhook to mark the payment CAPTURED. The client never marks anything as paid.
 */
export function usePayment() {
  const [state, setState] = useState<PaymentState>(IDLE);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const pay = useCallback(async (req: PayRequest): Promise<PaymentOutcome> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    haptic.impact();
    setState({ ...IDLE, phase: 'creating', purpose: req.purpose });

    const returnUrl = Linking.createURL('payment-complete');
    const body: Record<string, unknown> = { purpose: req.purpose, channel: 'mobile', return_url: returnUrl };
    if (req.purpose !== 'PRIEST_ONBOARDING') body.booking_id = req.bookingId;
    if (req.purpose === 'DAKSHINA_TIP') body.amount = req.amount;

    const { data, error } = await supabase.functions.invoke<CreatePaymentResponse>('create-payment', { body });
    if (controller.signal.aborted) return 'CLOSED';
    if (error || !data || data.channel !== 'mobile') {
      const message = error ? await functionErrorMessage(error) : 'The payment gateway returned an unexpected response.';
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

    if (outcome === 'CAPTURED') {
      haptic.success();
      setState((s) => ({ ...s, phase: 'captured', message: null }));
    } else if (outcome === 'FAILED') {
      haptic.error();
      setState((s) => ({ ...s, phase: 'failed', message: 'The payment did not go through. No money was taken; please try again.' }));
    } else if (outcome === 'TIMEOUT') {
      setState((s) => ({
        ...s,
        phase: 'timeout',
        message: dismissed
          ? 'The payment window was closed before it finished. If you did pay, it will reflect here automatically.'
          : 'We have not received confirmation from the bank yet. If money was debited it will reflect here automatically.',
      }));
    }
    return outcome;
  }, []);

  const close = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState(IDLE);
  }, []);

  return { state, pay, close, busy: state.phase === 'creating' || state.phase === 'checkout' || state.phase === 'confirming' };
}
