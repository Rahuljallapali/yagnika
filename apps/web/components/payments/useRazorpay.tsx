'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CheckCircle2, CircleAlert, Clock3, XCircle } from 'lucide-react';
import {
  colors,
  formatINR,
  logoMarkSvg,
  PAYMENT_PURPOSE_LABEL_I18N,
  type CreatePaymentResponse,
  type PaymentPurpose,
  type PaymentStatus,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { functionErrorMessage } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { Modal } from '@/components/ui/Modal';
import { Diya } from '@/components/brand/Diya';

const CHECKOUT_SRC = 'https://checkout.razorpay.com/v1/checkout.js';

interface RazorpaySuccess {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}
interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  image?: string;
  prefill?: { name?: string; email?: string; contact?: string };
  notes?: Record<string, string>;
  theme?: { color?: string };
  handler: (resp: RazorpaySuccess) => void;
  modal?: { ondismiss?: () => void; confirm_close?: boolean; escape?: boolean };
}
interface RazorpayInstance {
  open(): void;
  on(event: 'payment.failed', cb: (resp: { error: { description?: string; reason?: string } }) => void): void;
}
declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

export type PayRequest =
  | { purpose: 'PRIEST_ONBOARDING' }
  | { purpose: 'SAMAGRI_ORDER'; order_id: string }
  | { purpose: 'BOOKING_ADVANCE' | 'BOOKING_BALANCE'; booking_id: string }
  | { purpose: 'DAKSHINA_TIP'; booking_id: string; amount: number };

export type PayPhase = 'idle' | 'creating' | 'checkout' | 'confirming' | 'captured' | 'duplicate' | 'failed' | 'not_completed' | 'pending' | 'error';

/** The `error` code of a failed Edge Function call, if it sent one. */
async function functionErrorCode(error: unknown): Promise<string | null> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx && typeof (ctx as Response).clone === 'function') {
    try {
      return ((await (ctx as Response).clone().json()) as { error?: string })?.error ?? null;
    } catch {
      return null;
    }
  }
  return null;
}

function waitForRazorpay(timeoutMs = 15000): Promise<NonNullable<Window['Razorpay']>> {
  return new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    // The <Script> tag may not have been rendered yet (or was blocked) — inject it directly as well.
    if (!document.querySelector(`script[src="${CHECKOUT_SRC}"]`)) {
      const s = document.createElement('script');
      s.src = CHECKOUT_SRC;
      s.async = true;
      document.body.appendChild(s);
    }
    const started = Date.now();
    const t = window.setInterval(() => {
      if (window.Razorpay) {
        window.clearInterval(t);
        resolve(window.Razorpay);
      } else if (Date.now() - started > timeoutMs) {
        window.clearInterval(t);
        reject(new Error('RAZORPAY_LOAD_FAILED'));
      }
    }, 150);
  });
}

const logoDataUri = () => `data:image/svg+xml;base64,${window.btoa(logoMarkSvg)}`;

/**
 * Razorpay Checkout for the web. The client never marks anything as paid: after the checkout
 * closes we wait for `payments.status` to change (realtime + polling), which only the server does —
 * on the signature-verified webhook, or when verify-payment looks the order up with Razorpay.
 * A payment for something already paid (`surplus`) is shown as such: it is refunded automatically.
 */
export function useRazorpay(
  opts: {
    onCaptured?: (paymentId: string, purpose: PaymentPurpose) => void;
    /** Called when the user closes the result dialog (any outcome). */
    onClosed?: (phase: PayPhase) => void;
  } = {},
) {
  const supabase = createClient();
  const { locale, t } = useI18n();
  const [phase, setPhase] = useState<PayPhase>('idle');
  const [error, setError] = useState<string | null>(null);
  const [failureReason, setFailureReason] = useState<string | null>(null);
  const [info, setInfo] = useState<{ purpose: PaymentPurpose; amount: number; description: string } | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onCapturedRef = useRef(opts.onCaptured);
  const onClosedRef = useRef(opts.onClosed);
  const phaseRef = useRef<PayPhase>('idle');
  useEffect(() => {
    onCapturedRef.current = opts.onCaptured;
    onClosedRef.current = opts.onClosed;
    phaseRef.current = phase;
  });

  const stopWatching = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  const watch = useCallback(
    (paymentId: string, purpose: PaymentPurpose, source: 'handler' | 'dismiss') => {
      stopWatching();
      setPhase('confirming');
      let settled = false;
      let lastStatus: PaymentStatus = 'CREATED';

      const settle = (next: PayPhase) => {
        if (settled) return;
        settled = true;
        stopWatching();
        setPhase(next);
        if (next === 'captured') onCapturedRef.current?.(paymentId, purpose);
      };

      const consider = (status: PaymentStatus, surplus = false) => {
        lastStatus = status;
        if (surplus && (status === 'CAPTURED' || status === 'REFUNDED')) settle('duplicate');
        else if (status === 'CAPTURED') settle('captured');
        // After a successful checkout a FAILED row can be an earlier attempt in the same modal; the
        // capture webhook will overwrite it, so only treat FAILED as final when the user dismissed.
        else if (status === 'FAILED' && source === 'dismiss') settle('failed');
      };

      const channel = supabase
        .channel(`payment-${paymentId}`)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'payments', filter: `id=eq.${paymentId}` }, (payload) => {
          const row = payload.new as { status: PaymentStatus; surplus?: boolean };
          consider(row.status, row.surplus);
        })
        .subscribe();

      // Ask Razorpay through the server now and then (in case the webhook is slow or missed).
      const verify = async () => {
        const { data } = await supabase.functions.invoke<{ status: PaymentStatus; surplus: boolean }>('verify-payment', { body: { payment_id: paymentId } });
        if (data?.status) consider(data.status, data.surplus);
      };
      let ticks = 0;
      const poll = async () => {
        ticks++;
        if (ticks % 3 === 1) return verify();
        const { data } = await supabase.from('payments').select('status, surplus').eq('id', paymentId).maybeSingle();
        if (data?.status) consider(data.status as PaymentStatus, !!data.surplus);
      };
      void poll();
      const interval = window.setInterval(poll, 2500);
      const timeout = window.setTimeout(
        () => {
          if (lastStatus === 'FAILED') settle('failed');
          else settle(source === 'dismiss' ? 'not_completed' : 'pending');
        },
        source === 'dismiss' ? 12000 : 120000,
      );

      cleanupRef.current = () => {
        window.clearInterval(interval);
        window.clearTimeout(timeout);
        void supabase.removeChannel(channel);
      };
    },
    [stopWatching, supabase],
  );

  const pay = useCallback(
    async (req: PayRequest) => {
      stopWatching();
      setError(null);
      setFailureReason(null);
      setPhase('creating');

      const { data, error: fnError } = await supabase.functions.invoke<CreatePaymentResponse>('create-payment', {
        body: { ...req, channel: 'web' },
      });
      if (fnError && (await functionErrorCode(fnError)) === 'ALREADY_PAID') {
        // An earlier checkout for this was paid after all (its confirmation had not arrived yet).
        setInfo(null);
        setPhase('captured');
        onCapturedRef.current?.('', req.purpose);
        return;
      }
      if (fnError || !data) {
        setError(fnError ? await functionErrorMessage(fnError, locale) : t.payment.startFailed);
        setPhase('error');
        return;
      }
      if (data.channel !== 'web') {
        setError(t.payment.unexpected);
        setPhase('error');
        return;
      }
      setInfo({ purpose: req.purpose, amount: data.amount_paise / 100, description: data.description });

      let Razorpay: NonNullable<Window['Razorpay']>;
      try {
        Razorpay = await waitForRazorpay();
      } catch {
        setError(t.payment.loadFailed);
        setPhase('error');
        return;
      }

      setPhase('checkout');
      const rzp = new Razorpay({
        key: data.key_id,
        order_id: data.order_id,
        amount: data.amount_paise,
        currency: data.currency,
        name: data.name,
        description: data.description,
        image: logoDataUri(),
        prefill: data.prefill,
        notes: { payment_id: data.payment_id },
        theme: { color: colors.saffron },
        handler: () => watch(data.payment_id, req.purpose, 'handler'),
        modal: { ondismiss: () => watch(data.payment_id, req.purpose, 'dismiss'), confirm_close: true },
      });
      rzp.on('payment.failed', (resp) => setFailureReason(resp.error?.description ?? resp.error?.reason ?? null));
      rzp.open();
    },
    [stopWatching, supabase, watch, locale, t],
  );

  const reset = useCallback(() => {
    const finalPhase = phaseRef.current;
    stopWatching();
    setPhase('idle');
    setError(null);
    setFailureReason(null);
    onClosedRef.current?.(finalPhase);
  }, [stopWatching]);

  const busy = phase === 'creating' || phase === 'checkout' || phase === 'confirming';
  const showDialog = phase === 'creating' || phase === 'confirming' || phase === 'captured' || phase === 'duplicate' || phase === 'failed' || phase === 'pending' || phase === 'not_completed' || phase === 'error';
  const dismissible = phase !== 'creating' && phase !== 'confirming';
  const label = info ? PAYMENT_PURPOSE_LABEL_I18N[locale][info.purpose] : t.payment.title;

  const dialog = (
    <>
      <Script src={CHECKOUT_SRC} strategy="lazyOnload" />
      <Modal open={showDialog} onClose={reset} title={label} size="sm" dismissible={dismissible}
        footer={dismissible ? <button type="button" className="btn-primary" onClick={reset}>{phase === 'captured' ? t.payment.done : t.common.close}</button> : undefined}
      >
        <div className="flex flex-col items-center py-4 text-center" aria-live="polite">
          {phase === 'creating' && (
            <>
              <Diya size={56} label={t.payment.preparing} />
              <p className="mt-4 font-semibold">{t.payment.preparing}</p>
            </>
          )}
          {phase === 'confirming' && (
            <>
              <Diya size={56} label={t.payment.confirming} />
              <p className="mt-4 font-semibold">{t.payment.confirming}</p>
              <p className="mt-1 text-sm text-muted">{t.payment.confirmingText}</p>
            </>
          )}
          {phase === 'captured' && (
            <>
              <CheckCircle2 className="h-14 w-14 text-success" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.received}</p>
              {info && <p className="mt-1 text-sm text-sandalwood-soft">{formatINR(info.amount)} · {label}</p>}
            </>
          )}
          {phase === 'duplicate' && (
            <>
              <CircleAlert className="h-14 w-14 text-marigold" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.duplicate}</p>
              <p className="mt-1 text-sm text-sandalwood-soft">{t.payment.duplicateText}</p>
            </>
          )}
          {phase === 'failed' && (
            <>
              <XCircle className="h-14 w-14 text-danger" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.failed}</p>
              <p className="mt-1 text-sm text-sandalwood-soft">{failureReason ?? t.payment.failedText}</p>
            </>
          )}
          {phase === 'not_completed' && (
            <>
              <CircleAlert className="h-14 w-14 text-marigold" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.notCompleted}</p>
              <p className="mt-1 text-sm text-sandalwood-soft">
                {failureReason ?? t.payment.notCompletedText}
              </p>
            </>
          )}
          {phase === 'pending' && (
            <>
              <Clock3 className="h-14 w-14 text-marigold" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.stillConfirming}</p>
              <p className="mt-1 text-sm text-sandalwood-soft">{t.payment.stillConfirmingText}</p>
            </>
          )}
          {phase === 'error' && (
            <>
              <XCircle className="h-14 w-14 text-danger" aria-hidden />
              <p className="mt-3 text-lg font-bold">{t.payment.couldNotStart}</p>
              <p className="mt-1 text-sm text-sandalwood-soft">{error}</p>
            </>
          )}
        </div>
      </Modal>
    </>
  );

  return { pay, phase, busy, error, reset, dialog };
}
