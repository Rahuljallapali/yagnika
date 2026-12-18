'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { computeQuote, formatDateTimeIST, formatINR, friendlyError, upiPayLink, type PlatformSettings } from '@yagnika/shared';
import { UpiQr } from '@/components/payments/UpiQr';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Draft = {
  priest_onboarding_fee: string;
  commission_percent: string;
  platform_fee: string;
  delivery_fee: string;
  free_delivery_min: string;
  auto_cancel_hours: string;
};

const FIELDS: { key: keyof Draft; label: string; hint: string; min: number; max?: number; suffix: string }[] = [
  { key: 'priest_onboarding_fee', label: 'Pandit onboarding fee', hint: 'One-time verification fee paid by Pandits.', min: 1, suffix: '₹' },
  {
    key: 'commission_percent',
    label: 'Commission %',
    hint: 'Yagnika’s share of the Dakshina, paid online at booking together with the full Samagri kit. The rest of the Dakshina the devotee pays the Pandit directly after the pooja. Applies to new bookings only (0–100).',
    min: 0,
    max: 100,
    suffix: '%',
  },
  {
    key: 'platform_fee',
    label: 'Platform fee per booking',
    hint: 'Optional fixed fee added to the online part. Keep it at 0 under the commission model — the line is hidden from devotees when it is 0.',
    min: 0,
    suffix: '₹',
  },
  { key: 'delivery_fee', label: 'Samagri delivery fee', hint: 'Charged on home-delivery Samagri orders below the free-delivery minimum.', min: 0, suffix: '₹' },
  { key: 'free_delivery_min', label: 'Free delivery minimum', hint: 'Samagri orders with an item subtotal at or above this ship free (0 = always free).', min: 0, suffix: '₹' },
  {
    key: 'auto_cancel_hours',
    label: 'Cancel if no Pandit accepts',
    hint: 'Hours before the pooja. A paid booking still without a Pandit then is cancelled with a full refund, and the devotee is told. Bookings made later than this wait half the time left. Applies to new bookings (2–72).',
    min: 2,
    max: 72,
    suffix: 'hours',
  },
];

const ANNOUNCEMENT_MAX = 280;
const LANGS: { key: 'en' | 'te' | 'hi'; label: string; cls?: string; required?: boolean }[] = [
  { key: 'en', label: 'English', required: true },
  { key: 'te', label: 'Telugu (తెలుగు)' },
  { key: 'hi', label: 'Hindi (हिन्दी)', cls: 'font-deva' },
];

export function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const [saved, setSaved] = useState(initial);
  const [annActive, setAnnActive] = useState(initial.announcement_active);
  const [policy, setPolicy] = useState({
    free_cancel_hours: String(initial.free_cancel_hours),
    last_minute_hours: String(initial.last_minute_hours),
    late_cancel_fee_percent: String(initial.late_cancel_fee_percent),
    last_minute_fee_percent: String(initial.last_minute_fee_percent),
  });
  const [biz, setBiz] = useState({
    legal_name: initial.legal_name ?? '',
    support_email: initial.support_email ?? '',
    business_address: initial.business_address ?? '',
    gstin: initial.gstin ?? '',
  });
  const pol = {
    free: Number(policy.free_cancel_hours),
    last: Number(policy.last_minute_hours),
    late: Number(policy.late_cancel_fee_percent),
    lastPct: Number(policy.last_minute_fee_percent),
  };
  const policyValid =
    [pol.free, pol.last, pol.late, pol.lastPct].every(Number.isInteger) && pol.free >= 1 && pol.free <= 168 && pol.last >= 0 && pol.last < pol.free && pol.late <= 100 && pol.lastPct <= 100;
  const policySummary = policyValid
    ? `Free cancellation until ${pol.free} h before the muhurat (or any time before a Pandit accepts). Between ${pol.last} and ${pol.free} h: ${pol.late}% of the booking value is kept. Less than ${pol.last} h, or once the Pandit is on the way: ${pol.lastPct}%. The fee never exceeds what was paid and goes to the Pandit.`
    : 'Enter whole numbers: free window 1–168 h, last-minute window below it, percentages 0–100.';
  const [helpPhone, setHelpPhone] = useState(initial.helpline_phone ?? '');
  const [helpWa, setHelpWa] = useState(initial.helpline_whatsapp);
  const [upi, setUpi] = useState({ enabled: initial.upi_enabled, id: initial.upi_id ?? '', name: initial.upi_payee_name ?? '' });
  const upiIdValid = /^[A-Za-z0-9._-]{2,64}@[A-Za-z][A-Za-z0-9.-]{1,64}$/.test(upi.id.trim());
  const upiNameValid = upi.name.trim().length >= 2 && upi.name.trim().length <= 80;
  const [razorpayOn, setRazorpayOn] = useState(initial.razorpay_enabled !== false);
  const [smsOn, setSmsOn] = useState(initial.sms_login_enabled === true);
  const [helpHours, setHelpHours] = useState<Record<'en' | 'te' | 'hi', string>>({
    en: initial.helpline_hours?.en ?? '',
    te: initial.helpline_hours?.te ?? '',
    hi: initial.helpline_hours?.hi ?? '',
  });
  const [ann, setAnn] = useState<Record<'en' | 'te' | 'hi', string>>({
    en: initial.announcement?.en ?? '',
    te: initial.announcement?.te ?? '',
    hi: initial.announcement?.hi ?? '',
  });
  const [draft, setDraft] = useState<Draft>({
    priest_onboarding_fee: String(initial.priest_onboarding_fee),
    commission_percent: String(initial.commission_percent),
    platform_fee: String(initial.platform_fee),
    delivery_fee: String(initial.delivery_fee),
    free_delivery_min: String(initial.free_delivery_min),
    auto_cancel_hours: String(initial.auto_cancel_hours ?? 24),
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const parsed = useMemo(() => {
    const out = {} as Record<keyof Draft, number>;
    for (const f of FIELDS) out[f.key] = Number(draft[f.key]);
    return out;
  }, [draft]);

  const invalid = FIELDS.find((f) => {
    const v = parsed[f.key];
    return !Number.isInteger(v) || v < f.min || (f.max !== undefined && v > f.max);
  });

  const example = invalid ? null : computeQuote({ base_dakshina: 5100, samagri_kit_price: 3500 }, 'KIT', 'ADVANCE', parsed);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (invalid) return setMsg({ tone: 'error', text: `${invalid.label} must be a whole number${invalid.max ? ` between ${invalid.min} and ${invalid.max}` : ` of at least ${invalid.min}`}.` });
    if (annActive && !ann.en.trim()) return setMsg({ tone: 'error', text: 'Enter the English announcement text — it is shown wherever a translation is missing.' });
    const announcement: Partial<Record<'en' | 'te' | 'hi', string>> = {};
    for (const l of LANGS) if (ann[l.key].trim()) announcement[l.key] = ann[l.key].trim().slice(0, ANNOUNCEMENT_MAX);
    const phone = helpPhone.replace(/[\s-]/g, '');
    if (phone && !/^(\+91)?[0-9]{10,11}$/.test(phone)) return setMsg({ tone: 'error', text: 'Helpline number: 10 digits (mobile) or 11 digits with the STD code, optionally starting with +91.' });
    if (!policyValid) return setMsg({ tone: 'error', text: `Cancellation policy: ${policySummary}` });
    if (upi.id.trim() && !upiIdValid) return setMsg({ tone: 'error', text: 'UPI ID should look like name@bank (e.g. 8374939925@ibl).' });
    if (upi.name.trim() && !upiNameValid) return setMsg({ tone: 'error', text: 'UPI payee name: 2–80 characters, exactly as your UPI app shows it.' });
    if (upi.enabled && (!upiIdValid || !upiNameValid)) return setMsg({ tone: 'error', text: 'To turn on Pay by UPI, enter the UPI ID and the payee name.' });
    if (!razorpayOn && !upi.enabled) return setMsg({ tone: 'error', text: 'Keep at least one payment method on: turn on Pay by UPI before switching Razorpay off.' });
    const email = biz.support_email.trim();
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return setMsg({ tone: 'error', text: 'Enter a valid support email.' });
    const gstin = biz.gstin.trim().toUpperCase();
    if (gstin && !/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)) return setMsg({ tone: 'error', text: 'GSTIN should look like 36ABCDE1234F1Z5 (or leave it empty).' });
    const helpline_hours: Partial<Record<'en' | 'te' | 'hi', string>> = {};
    for (const l of LANGS) if (helpHours[l.key].trim()) helpline_hours[l.key] = helpHours[l.key].trim().slice(0, 80);
    setBusy(true);
    setMsg(null);
    const { data, error } = await createClient()
      .from('platform_settings')
      .update({
        ...parsed,
        announcement,
        announcement_active: annActive,
        helpline_phone: phone || null,
        helpline_whatsapp: helpWa,
        helpline_hours,
        upi_enabled: upi.enabled,
        upi_id: upi.id.trim() || null,
        upi_payee_name: upi.name.trim() || null,
        razorpay_enabled: razorpayOn,
        sms_login_enabled: smsOn,
        free_cancel_hours: pol.free,
        last_minute_hours: pol.last,
        late_cancel_fee_percent: pol.late,
        last_minute_fee_percent: pol.lastPct,
        legal_name: biz.legal_name.trim() || null,
        support_email: email || null,
        business_address: biz.business_address.trim() || null,
        gstin: gstin || null,
      })
      .eq('id', 1)
      .select('*')
      .single();
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) });
    setSaved(data as PlatformSettings);
    setMsg({ tone: 'success', text: 'Settings saved.' });
  }

  return (
    <form onSubmit={save} noValidate className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card-arch space-y-5 px-5 pt-7 pb-6 sm:px-7">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <label htmlFor={`set-${f.key}`} className="label">
              {f.label}
            </label>
            <div className="flex max-w-xs">
              {f.suffix === '₹' && <span className="inline-flex items-center rounded-l-xl border border-r-0 border-line bg-sand px-3 font-semibold">₹</span>}
              <input
                id={`set-${f.key}`}
                inputMode="numeric"
                className={`input ${f.suffix === '₹' ? 'rounded-l-none' : 'rounded-r-none'}`}
                value={draft[f.key]}
                onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value.replace(/\D/g, '') })}
                aria-describedby={`set-${f.key}-hint`}
              />
              {f.suffix !== '₹' && <span className="inline-flex items-center rounded-r-xl border border-l-0 border-line bg-sand px-3 font-semibold">{f.suffix}</span>}
            </div>
            <p id={`set-${f.key}-hint`} className="hint">
              {f.hint}
            </p>
          </div>
        ))}

        <fieldset className="border-t border-dashed border-line pt-5">
          <legend className="sr-only">Cancellation policy</legend>
          <p className="label !mb-0">Cancellation policy (pooja bookings)</p>
          <p className="hint !mt-0">Applies when a devotee cancels. Cancellations by Yagnika or the Pandit are always free. Shown on the Refund policy page.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-4">
            {(
              [
                ['free_cancel_hours', 'Free until (hours before)'],
                ['last_minute_hours', 'Last-minute window (hours)'],
                ['late_cancel_fee_percent', 'Late fee (%)'],
                ['last_minute_fee_percent', 'Last-minute fee (%)'],
              ] as const
            ).map(([k, l]) => (
              <div key={k}>
                <label htmlFor={`pol-${k}`} className="label">
                  {l}
                </label>
                <input id={`pol-${k}`} inputMode="numeric" className="input" value={policy[k]} onChange={(e) => setPolicy({ ...policy, [k]: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
              </div>
            ))}
          </div>
          <p className={`mt-2 rounded-xl px-3 py-2 text-sm ${policyValid ? 'bg-sand/60 text-sandalwood' : 'bg-red-50 text-danger'}`} aria-live="polite">
            {policySummary}
          </p>
        </fieldset>

        <fieldset className="border-t border-dashed border-line pt-5">
          <legend className="sr-only">Business details</legend>
          <p className="label !mb-0">Business details</p>
          <p className="hint !mt-0">Shown on the Contact page, policy pages and receipts. Empty lines are hidden.</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="biz-name" className="label">
                Legal name
              </label>
              <input id="biz-name" className="input" maxLength={120} value={biz.legal_name} onChange={(e) => setBiz({ ...biz, legal_name: e.target.value })} placeholder="Yagnika Seva Private Limited" />
            </div>
            <div>
              <label htmlFor="biz-email" className="label">
                Support email
              </label>
              <input id="biz-email" type="email" className="input" maxLength={120} value={biz.support_email} onChange={(e) => setBiz({ ...biz, support_email: e.target.value })} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="biz-addr" className="label">
                Registered address
              </label>
              <textarea id="biz-addr" rows={2} className="input" maxLength={300} value={biz.business_address} onChange={(e) => setBiz({ ...biz, business_address: e.target.value })} />
              <p className="hint">The city of this address is the jurisdiction named in the Terms.</p>
            </div>
            <div>
              <label htmlFor="biz-gst" className="label">
                GSTIN <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="biz-gst" className="input font-mono uppercase" maxLength={15} value={biz.gstin} onChange={(e) => setBiz({ ...biz, gstin: e.target.value.toUpperCase() })} />
            </div>
          </div>
        </fieldset>

        <fieldset className="border-t border-dashed border-line pt-5" data-testid="settings-upi">
          <legend className="sr-only">Pay by UPI</legend>
          <p className="label !mb-0">Pay by UPI (manual verification)</p>
          <p className="hint !mt-0 mb-3">
            Customers can pay this UPI ID by QR / UPI app and enter the UTR; you confirm each payment under Money → UPI to verify. Refunds for UPI payments are manual — send the money back by UPI or bank transfer and use “Mark refunded manually”.
          </p>
          <label className="flex items-center gap-2 text-sm font-semibold text-sandalwood">
            <input type="checkbox" id="upi-enabled" className="h-4 w-4 accent-saffron" checked={upi.enabled} onChange={(e) => setUpi({ ...upi, enabled: e.target.checked })} />
            Offer “Pay by UPI” to customers
          </label>
          <div className="mt-3 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
            <div>
              <label htmlFor="upi-id" className="label">
                UPI ID
              </label>
              <input id="upi-id" className="input font-mono" maxLength={130} value={upi.id} onChange={(e) => setUpi({ ...upi, id: e.target.value.trim() })} placeholder="8374939925@ibl" />
              {upi.id && !upiIdValid && <p className="hint text-danger">Should look like name@bank.</p>}
            </div>
            <div>
              <label htmlFor="upi-name" className="label">
                Payee name
              </label>
              <input id="upi-name" className="input" maxLength={80} value={upi.name} onChange={(e) => setUpi({ ...upi, name: e.target.value })} placeholder="As shown in your UPI app" />
              <p className="hint">Shown to customers so they can check they are paying the right account.</p>
            </div>
            {upiIdValid && upiNameValid && (
              <div className="text-center text-xs text-muted">
                <UpiQr value={upiPayLink({ upiId: upi.id.trim(), payeeName: upi.name.trim(), amount: 1, note: 'Yagnika test' })} label="Preview QR for ₹1" size={128} />
                <span className="mt-1 block">Preview · ₹1 test</span>
              </div>
            )}
          </div>
        </fieldset>
        <fieldset className="border-t border-dashed border-line pt-5" data-testid="settings-switches">
          <legend className="sr-only">Razorpay and sign-in</legend>
          <p className="label !mb-0">Razorpay and mobile sign-in</p>
          <label className="mt-2 flex items-start gap-2 text-sm font-semibold text-sandalwood">
            <input type="checkbox" id="razorpay-enabled" className="mt-0.5 h-4 w-4 accent-saffron" checked={razorpayOn} onChange={(e) => setRazorpayOn(e.target.checked)} />
            <span>
              Offer online payment with Razorpay
              <span className="hint !mt-0 block font-normal">
                Keep this <strong>off while Razorpay is in test mode</strong> — test payments are fake money but would confirm real bookings. When off, customers see only “Pay by UPI” (turn that on above). Switch on after Razorpay KYC and Live keys.
              </span>
            </span>
          </label>
          <label className="mt-3 flex items-start gap-2 text-sm font-semibold text-sandalwood">
            <input type="checkbox" id="sms-login-enabled" className="mt-0.5 h-4 w-4 accent-saffron" checked={smsOn} onChange={(e) => setSmsOn(e.target.checked)} />
            <span>
              Show “Sign in with mobile number” (code on WhatsApp)
              <span className="hint !mt-0 block font-normal">
                Turn on only after the WhatsApp Cloud API secrets and the Supabase “Send SMS” hook are set up and a test code has arrived — otherwise customers get “Mobile sign-in unavailable”. Email and Google sign-in always stay available.
              </span>
            </span>
          </label>
        </fieldset>
        <fieldset className="border-t border-dashed border-line pt-5">
          <legend className="sr-only">Helpline</legend>
          <p className="label !mb-0">Customer helpline</p>
          <p className="hint !mt-0">
            Yagnika’s own number. Shown at the end of the poojas list (“Don’t see your pooja?”), when a search finds nothing, on poojas whose price varies, and in the
            footer. Leave empty to hide it everywhere. Devotee and Pandit numbers stay private regardless.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="w-56">
              <label htmlFor="set-help-phone" className="label">
                Phone
              </label>
              <input
                id="set-help-phone"
                type="tel"
                inputMode="tel"
                className="input"
                value={helpPhone}
                onChange={(e) => setHelpPhone(e.target.value.replace(/[^\d+\s-]/g, '').slice(0, 16))}
                placeholder="+919876543210"
              />
            </div>
            <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-sandalwood">
              <input type="checkbox" className="h-4 w-4 accent-saffron" checked={helpWa} onChange={(e) => setHelpWa(e.target.checked)} />
              Also takes WhatsApp messages
            </label>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {LANGS.map((l) => (
              <div key={l.key}>
                <label htmlFor={`help-hours-${l.key}`} className="label">
                  Hours · {l.label}
                </label>
                <input
                  id={`help-hours-${l.key}`}
                  className={`input ${l.cls ?? ''}`}
                  lang={l.key}
                  maxLength={80}
                  value={helpHours[l.key]}
                  onChange={(e) => setHelpHours({ ...helpHours, [l.key]: e.target.value })}
                  placeholder={l.key === 'en' ? '9 am – 8 pm, all days' : ''}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="border-t border-dashed border-line pt-5">
          <legend className="sr-only">Site announcement</legend>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="label !mb-0">Site announcement</p>
              <p className="hint !mt-0">A banner under the header on every page (home included). Visitors can dismiss it for their session.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={annActive}
              onClick={() => setAnnActive(!annActive)}
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition ${annActive ? 'border-success/40 bg-green-50 text-success' : 'border-stone-300 bg-stone-100 text-muted'}`}
            >
              <span className={`relative h-5 w-9 rounded-full transition ${annActive ? 'bg-success' : 'bg-stone-300'}`}>
                <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${annActive ? 'left-[18px]' : 'left-0.5'}`} />
              </span>
              {annActive ? 'Showing' : 'Hidden'}
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {LANGS.map((l) => (
              <div key={l.key}>
                <label htmlFor={`ann-${l.key}`} className="label">
                  {l.label} {!l.required && <span className="font-normal text-muted">(optional — English is shown if empty)</span>}
                </label>
                <textarea
                  id={`ann-${l.key}`}
                  rows={2}
                  maxLength={ANNOUNCEMENT_MAX}
                  className={`input ${l.cls ?? ''}`}
                  lang={l.key}
                  value={ann[l.key]}
                  onChange={(e) => setAnn({ ...ann, [l.key]: e.target.value })}
                  placeholder={l.key === 'en' ? 'e.g. Karthika Masam special: book Rudrabhishekam before 30 Nov' : ''}
                />
                <p className="hint text-right">
                  {ann[l.key].length}/{ANNOUNCEMENT_MAX}
                </p>
              </div>
            ))}
          </div>
        </fieldset>

        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-muted">Last updated {formatDateTimeIST(saved.updated_at)}</p>
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner label="Saving…" /> : 'Save settings'}
          </button>
        </div>
      </div>
      <aside className="card h-fit px-5 py-5 text-sm">
        <p className="eyebrow">Preview</p>
        <p className="mt-1 text-sandalwood-soft">A ₹5,100 pooja with a ₹3,500 Samagri kit:</p>
        {example ? (
          <dl className="mt-3 space-y-1.5">
            {(
              [
                ['Dakshina', example.dakshina],
                ['Commission (online)', example.commission],
                ['Kit (online)', example.samagri],
                ['Platform fee (online)', example.platformFee],
                ['Pay now online', example.payNow],
                ['To the Pandit directly', example.payPanditDirect],
                ['Devotee pays in total', example.total],
              ] as const
            ).map(([k, v]) => (
              <div key={k} className="flex justify-between">
                <dt className="text-sandalwood-soft">{k}</dt>
                <dd className="font-semibold">{formatINR(v)}</dd>
              </div>
            ))}
          </dl>
        ) : (
          <p className="mt-3 text-danger">Enter valid values to see a preview.</p>
        )}
      </aside>
    </form>
  );
}
