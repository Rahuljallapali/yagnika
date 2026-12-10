'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { BadgeCheck, Clock3, CreditCard, QrCode } from 'lucide-react';
import { formatINR, PAYMENT_PURPOSE_LABEL_I18N, type Payment, type PaymentPurpose } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { UpiPanel, type UpiSettings } from './UpiPanel';
import { useRazorpay, type PayPhase, type PayRequest } from './useRazorpay';

/** What the UPI panel needs to show: the exact amount and a note (booking / order code). */
export type PayMeta = { amount: number; note: string };

/** `upiOnly`: Razorpay is switched off in Admin → Settings, so there is no choice screen to go back to. */
type Step = { req: PayRequest; meta: PayMeta; view: 'choose' | 'upi' | 'done'; method: 'RAZORPAY' | 'UPI'; upiOnly?: boolean; payment?: Payment };
type PaySettings = { upi: UpiSettings | null; razorpay: boolean };

/** Purposes that can be paid by UPI (balances are paid to the Pandit directly). */
const UPI_PURPOSES: PaymentPurpose[] = ['BOOKING_ADVANCE', 'SAMAGRI_ORDER', 'PRIEST_ONBOARDING', 'DAKSHINA_TIP'];

/**
 * Starts a payment. With UPI enabled in Admin → Settings the customer first chooses
 * "Pay online (Razorpay)" (default) or "Pay by UPI" (QR / UPI app + UTR, verified by Yagnika);
 * otherwise it goes straight to Razorpay. With Razorpay switched off it goes straight to UPI
 * (create-payment also refuses Razorpay then). `dialog` must be rendered once by the caller.
 */
export function usePayment(
  opts: {
    onCaptured?: (paymentId: string, purpose: PaymentPurpose) => void;
    onClosed?: (phase: PayPhase) => void;
    /** A UPI payment was submitted for verification (and the confirmation dialog closed) */
    onUpiSubmitted?: (p: Payment) => void;
  } = {},
) {
  const { t, locale } = useI18n();
  const U = t.upi;
  const razorpay = useRazorpay({ onCaptured: opts.onCaptured, onClosed: opts.onClosed });
  const [upi, setUpi] = useState<UpiSettings | null>(null);
  const [step, setStep] = useState<Step | null>(null);
  const onUpiRef = useRef(opts.onUpiSubmitted);
  useEffect(() => {
    onUpiRef.current = opts.onUpiSubmitted;
  });

  // Payment switches, loaded once; pay() waits for them so a quick first tap still gets the choice.
  const settingsRef = useRef<Promise<PaySettings> | null>(null);
  const loadSettings = useCallback(() => {
    settingsRef.current ??= Promise.resolve(
      createClient().from('platform_settings').select('upi_enabled, upi_id, upi_payee_name, razorpay_enabled').eq('id', 1).maybeSingle(),
    )
      .then(({ data }): PaySettings => {
        const s = data as { upi_enabled: boolean; upi_id: string | null; upi_payee_name: string | null; razorpay_enabled?: boolean } | null;
        return {
          upi: s?.upi_enabled && s.upi_id && s.upi_payee_name ? { upiId: s.upi_id, payeeName: s.upi_payee_name } : null,
          razorpay: s?.razorpay_enabled !== false,
        };
      })
      .catch((): PaySettings => ({ upi: null, razorpay: true }));
    return settingsRef.current;
  }, []);

  useEffect(() => {
    let live = true;
    void loadSettings().then((s) => {
      if (live) setUpi(s.upi);
    });
    return () => {
      live = false;
    };
  }, [loadSettings]);

  const pay = useCallback(
    async (req: PayRequest, meta?: PayMeta) => {
      const settings = await loadSettings();
      // Without UPI (or for a purpose UPI can't pay) → Razorpay; if that is switched off too, the
      // server answers RAZORPAY_DISABLED and the Razorpay dialog shows that message.
      if (!settings.upi || !meta || !UPI_PURPOSES.includes(req.purpose)) return razorpay.pay(req);
      setUpi(settings.upi);
      if (!settings.razorpay) setStep({ req, meta, view: 'upi', method: 'UPI', upiOnly: true });
      else setStep({ req, meta, view: 'choose', method: 'RAZORPAY' });
    },
    [razorpay, loadSettings],
  );

  const close = () => {
    const s = step;
    setStep(null);
    if (s?.view === 'done' && s.payment) onUpiRef.current?.(s.payment);
  };

  const proceed = () => {
    if (!step) return;
    if (step.method === 'RAZORPAY') {
      const req = step.req;
      setStep(null);
      void razorpay.pay(req);
    } else setStep({ ...step, view: 'upi' });
  };

  const label = step ? PAYMENT_PURPOSE_LABEL_I18N[locale][step.req.purpose] : '';
  const option = (m: 'RAZORPAY' | 'UPI', Icon: typeof CreditCard, title: string, sub: string) => (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-2xl border-2 bg-white/80 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
        step?.method === m ? 'border-saffron bg-orange-50/60' : 'border-line hover:border-gold',
      )}
    >
      <input type="radio" name="pay-method" className="sr-only" checked={step?.method === m} onChange={() => step && setStep({ ...step, method: m })} value={m} />
      <Icon className="mt-0.5 h-5 w-5 shrink-0 text-saffron" aria-hidden />
      <span>
        <span className="block font-semibold text-sandalwood">{title}</span>
        <span className="block text-xs text-sandalwood-soft">{sub}</span>
      </span>
    </label>
  );

  const dialog = (
    <>
      {razorpay.dialog}
      <Modal
        open={!!step}
        onClose={close}
        title={step?.view === 'done' ? U.submittedTitle : `${label} · ${step ? formatINR(step.meta.amount) : ''}`}
        size={step?.view === 'upi' ? 'lg' : 'md'}
        footer={
          step?.view === 'choose' ? (
            <>
              <button type="button" className="btn-ghost" onClick={close}>
                {t.common.cancel}
              </button>
              <button type="button" className="btn-primary" onClick={proceed} data-testid="pay-method-continue">
                {U.continue}
              </button>
            </>
          ) : step?.view === 'upi' ? (
            step.upiOnly ? (
              <button type="button" className="btn-ghost" onClick={close}>
                {t.common.cancel}
              </button>
            ) : (
              <button type="button" className="btn-ghost" onClick={() => setStep({ ...step, view: 'choose' })}>
                {U.back}
              </button>
            )
          ) : step?.view === 'done' ? (
            <button type="button" className="btn-primary" onClick={close}>
              {t.payment.done}
            </button>
          ) : undefined
        }
      >
        {step?.view === 'choose' && (
          <fieldset className="space-y-3" data-testid="pay-method">
            <legend className="mb-2 text-sm font-semibold text-sandalwood">{U.chooseTitle}</legend>
            {option('RAZORPAY', CreditCard, U.razorpay, U.razorpaySub)}
            {option('UPI', QrCode, U.upi, U.upiSub)}
          </fieldset>
        )}
        {step?.view === 'upi' && upi && (
          <UpiPanel upi={upi} req={step.req} amount={step.meta.amount} note={step.meta.note} onSubmitted={(payment) => setStep({ ...step, view: 'done', payment })} />
        )}
        {step?.view === 'done' && (
          <div className="flex flex-col items-center py-4 text-center" aria-live="polite" data-testid="upi-submitted">
            <Clock3 className="h-14 w-14 text-marigold" aria-hidden />
            <p className="mt-3 text-lg font-bold">{U.submittedTitle}</p>
            <p className="mt-1 text-sm text-sandalwood-soft">{U.submittedText}</p>
            {step.req.purpose === 'BOOKING_ADVANCE' && <p className="mt-1 text-sm text-sandalwood-soft">{U.submittedBooking}</p>}
            {step.payment?.utr && (
              <p className="mt-3 inline-flex items-center gap-1 rounded-full bg-sand px-3 py-1 font-mono text-xs text-sandalwood">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> UTR {step.payment.utr} · {formatINR(step.meta.amount)}
              </p>
            )}
          </div>
        )}
      </Modal>
    </>
  );

  return { pay, busy: razorpay.busy, phase: razorpay.phase, dialog, upiEnabled: !!upi };
}
