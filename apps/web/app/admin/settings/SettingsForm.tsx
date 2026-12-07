'use client';

import { useMemo, useState, type FormEvent } from 'react';
import { computeQuote, formatDateTimeIST, formatINR, friendlyError, type PlatformSettings } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Draft = {
  priest_onboarding_fee: string;
  platform_fee: string;
  advance_percent: string;
  min_advance: string;
  delivery_fee: string;
  free_delivery_min: string;
};

const FIELDS: { key: keyof Draft; label: string; hint: string; min: number; max?: number; suffix: string }[] = [
  { key: 'priest_onboarding_fee', label: 'Pandit onboarding fee', hint: 'One-time verification fee paid by Pandits.', min: 1, suffix: '₹' },
  { key: 'platform_fee', label: 'Platform fee per booking', hint: 'Added to every booking total; retained by the platform.', min: 0, suffix: '₹' },
  { key: 'advance_percent', label: 'Advance percentage', hint: 'Share of the total collected up front for “Advance token” bookings.', min: 1, max: 100, suffix: '%' },
  { key: 'min_advance', label: 'Minimum advance', hint: 'The advance is never lower than this (capped at the booking total).', min: 1, suffix: '₹' },
  { key: 'delivery_fee', label: 'Samagri delivery fee', hint: 'Charged on home-delivery Samagri orders below the free-delivery minimum.', min: 0, suffix: '₹' },
  { key: 'free_delivery_min', label: 'Free delivery minimum', hint: 'Samagri orders with an item subtotal at or above this ship free (0 = always free).', min: 0, suffix: '₹' },
];

export function SettingsForm({ initial }: { initial: PlatformSettings }) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState<Draft>({
    priest_onboarding_fee: String(initial.priest_onboarding_fee),
    platform_fee: String(initial.platform_fee),
    advance_percent: String(initial.advance_percent),
    min_advance: String(initial.min_advance),
    delivery_fee: String(initial.delivery_fee),
    free_delivery_min: String(initial.free_delivery_min),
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
    setBusy(true);
    setMsg(null);
    const { data, error } = await createClient().from('platform_settings').update(parsed).eq('id', 1).select('*').single();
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
              {f.suffix === '%' && <span className="inline-flex items-center rounded-r-xl border border-l-0 border-line bg-sand px-3 font-semibold">%</span>}
            </div>
            <p id={`set-${f.key}-hint`} className="hint">
              {f.hint}
            </p>
          </div>
        ))}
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
        <p className="mt-1 text-sandalwood-soft">A ₹5,100 pooja with a ₹3,500 kit and advance payment:</p>
        {example ? (
          <dl className="mt-3 space-y-1.5">
            {(
              [
                ['Dakshina', example.dakshina],
                ['Kit', example.samagri],
                ['Platform fee', example.platformFee],
                ['Total', example.total],
                ['Advance now', example.advance],
                ['Balance later', example.payableLater],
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
