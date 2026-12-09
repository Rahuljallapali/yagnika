'use client';

import { useState, type FormEvent } from 'react';
import { Check, Copy, Smartphone } from 'lucide-react';
import { formatINR, normalizeUtr, upiPayLink, UTR_PATTERN, type Payment } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { UpiQr } from './UpiQr';
import type { PayRequest } from './useRazorpay';

export interface UpiSettings {
  upiId: string;
  payeeName: string;
}

/**
 * Pay Yagnika's UPI ID: QR + "Open UPI app" link with the exact amount and the booking / order code
 * as the note, then the customer enters the UTR → submit_upi_payment (amount is computed server-side).
 */
export function UpiPanel({
  upi,
  req,
  amount,
  note,
  onSubmitted,
}: {
  upi: UpiSettings;
  req: PayRequest;
  amount: number;
  note: string;
  onSubmitted: (p: Payment) => void;
}) {
  const { t, fmt, err: errText } = useI18n();
  const U = t.upi;
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = upiPayLink({ upiId: upi.upiId, payeeName: upi.payeeName, amount, note });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = normalizeUtr(utr);
    if (!UTR_PATTERN.test(value)) return setError(U.errUtr);
    setBusy(true);
    setError(null);
    const { data, error: err } = await createClient().rpc('submit_upi_payment', {
      p_purpose: req.purpose,
      p_utr: value,
      p_booking_id: 'booking_id' in req ? req.booking_id : null,
      p_order_id: 'order_id' in req ? req.order_id : null,
      p_amount: req.purpose === 'DAKSHINA_TIP' ? req.amount : null,
    });
    setBusy(false);
    if (err) return setError(errText(err));
    onSubmitted(data as Payment);
  }

  return (
    <div className="space-y-4 text-sm" data-testid="upi-panel">
      <div className="flex flex-wrap items-start gap-4">
        <UpiQr value={link} label={fmt(U.qrLabel, { amount: formatINR(amount) })} />
        <dl className="min-w-0 flex-1 space-y-2">
          <div>
            <dt className="text-xs text-muted">{U.amount}</dt>
            <dd className="text-2xl font-bold text-saffron-dark" data-testid="upi-amount">
              {formatINR(amount)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{U.payTo}</dt>
            <dd className="font-semibold text-sandalwood">{upi.payeeName}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{U.upiId}</dt>
            <dd className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-semibold text-sandalwood select-all">{upi.upiId}</span>
              <button
                type="button"
                className="btn-outline btn-sm !py-1"
                onClick={() =>
                  void navigator.clipboard.writeText(upi.upiId).then(() => {
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  })
                }
              >
                {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />} {copied ? U.copied : U.copy}
              </button>
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">{U.note}</dt>
            <dd className="font-mono text-sandalwood">{note}</dd>
          </div>
          <a href={link} className="btn-primary btn-sm" data-testid="upi-open-app">
            <Smartphone className="h-4 w-4" aria-hidden /> {U.openApp}
          </a>
        </dl>
      </div>
      <ol className="list-decimal space-y-1 pl-5 text-sandalwood-soft">
        {U.steps.map((s) => (
          <li key={s}>{fmt(s, { amount: formatINR(amount), name: upi.payeeName })}</li>
        ))}
      </ol>
      <form onSubmit={submit} className="space-y-2" noValidate>
        <label htmlFor="upi-utr" className="label">
          {U.utr}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="upi-utr"
            className="input max-w-xs font-mono tracking-wider uppercase"
            inputMode="text"
            autoComplete="off"
            maxLength={40}
            placeholder={U.utrPlaceholder}
            value={utr}
            onChange={(e) => setUtr(e.target.value.replace(/[^A-Za-z0-9 ]/g, ''))}
            aria-describedby="upi-utr-help"
          />
          <button type="submit" className="btn-primary" disabled={busy || !utr.trim()}>
            {busy ? <Spinner label={U.submitting} /> : U.submit}
          </button>
        </div>
        <p id="upi-utr-help" className="hint">
          {U.utrHelp}
        </p>
        {error && <Alert tone="error">{error}</Alert>}
      </form>
    </div>
  );
}
