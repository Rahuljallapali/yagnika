'use client';

import { useMemo, useState } from 'react';
import { BadgeCheck, Home, LocateFixed, ShieldCheck } from 'lucide-react';
import { isValidPincode, normalizeIndianMobile, type Address } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { createClient } from '@/lib/supabase/client';
import { useGeolocation } from '@/lib/geo';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';

export interface AddressValue {
  label: string;
  contact_name: string;
  contact_phone: string;
  address_line: string;
  locality: string;
  city: string;
  pincode: string;
  lat: number | null;
  lng: number | null;
}

export function validateAddress(a: AddressValue, requireLocation: boolean, t: Dictionary['address']): string | null {
  if (requireLocation && (a.lat === null || a.lng === null)) return t.errPin;
  if (a.contact_name.trim().length < 2) return t.errName;
  if (!normalizeIndianMobile(a.contact_phone)) return t.errPhone;
  if (a.address_line.trim().length < 5) return t.errLine;
  if (a.locality.trim().length < 2) return t.errLocality;
  if (a.city.trim().length < 2) return t.errCity;
  if (!isValidPincode(a.pincode)) return t.errPincode;
  return null;
}

/**
 * Address selection: a saved address from `addresses`, or a new one (optionally pinned by GPS and
 * saved for next time). Returns the chosen address plus the picker UI.
 */
export function useAddressPicker({
  userId,
  initial,
  defaults,
  requireLocation = false,
  phoneHint,
}: {
  userId: string;
  initial: Address[];
  defaults: { name: string; phone: string };
  requireLocation?: boolean;
  /** Who gets to see the contact mobile (privacy note under the field) */
  phoneHint?: string;
}) {
  const { t, fmt, err: errText } = useI18n();
  const A = t.address;
  const [addresses, setAddresses] = useState<Address[]>(initial);
  const [mode, setMode] = useState<'saved' | 'new'>(initial.length ? 'saved' : 'new');
  const [savedId, setSavedId] = useState<string | null>(initial[0]?.id ?? null);
  const [form, setForm] = useState<AddressValue>({
    label: t.address.homeLabel,
    contact_name: defaults.name,
    contact_phone: defaults.phone,
    address_line: '',
    locality: '',
    city: '',
    pincode: '',
    lat: null,
    lng: null,
  });
  const [save, setSave] = useState(true);
  const geo = useGeolocation();

  const address: AddressValue | null = useMemo(() => {
    if (mode === 'saved') {
      const a = addresses.find((x) => x.id === savedId);
      return a
        ? { label: a.label, contact_name: a.contact_name, contact_phone: a.contact_phone, address_line: a.address_line, locality: a.locality, city: a.city, pincode: a.pincode, lat: a.lat, lng: a.lng }
        : null;
    }
    return form;
  }, [mode, addresses, savedId, form]);

  const validate = () => (address ? validateAddress(address, requireLocation, A) : A.errChoose);

  /** Saves a new address when asked to (only possible once it has a GPS pin). Returns an error message or null. */
  async function persist(): Promise<string | null> {
    if (mode !== 'new' || !save || form.lat === null || form.lng === null) return null;
    const { data, error } = await createClient()
      .from('addresses')
      .insert({
        user_id: userId,
        label: form.label.trim() || t.address.homeLabel,
        contact_name: form.contact_name.trim(),
        contact_phone: normalizeIndianMobile(form.contact_phone),
        address_line: form.address_line.trim(),
        locality: form.locality.trim(),
        city: form.city.trim(),
        pincode: form.pincode.trim(),
        lat: form.lat,
        lng: form.lng,
        is_default: addresses.length === 0,
      })
      .select('*')
      .single();
    if (error) return fmt(A.errSave, { error: errText(error) });
    const saved = data as Address;
    setAddresses((list) => [saved, ...list]);
    setSavedId(saved.id);
    setMode('saved');
    setSave(false);
    return null;
  }

  async function pin() {
    const pt = await geo.locate();
    if (pt) setForm((f) => ({ ...f, lat: pt.lat, lng: pt.lng }));
  }

  const hintLine = (id?: string) =>
    phoneHint && (
      <p id={id} className="hint flex items-start gap-1">
        <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden /> {phoneHint}
      </p>
    );

  const field = (
    key: keyof AddressValue,
    label: string,
    extra: React.InputHTMLAttributes<HTMLInputElement> = {},
    transform?: (v: string) => string,
    hint?: React.ReactNode,
  ) => (
    <div>
      <label htmlFor={`ap-${key}`} className="label">
        {label}
      </label>
      <input
        id={`ap-${key}`}
        className="input"
        value={String(form[key] ?? '')}
        onChange={(e) => setForm({ ...form, [key]: transform ? transform(e.target.value) : e.target.value })}
        aria-describedby={hint ? `ap-${key}-hint` : undefined}
        {...extra}
      />
      {hint}
    </div>
  );

  const element = (
    <div className="space-y-4">
      {addresses.length > 0 && (
        <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1 sm:max-w-sm" role="tablist" aria-label={A.source}>
          {(['saved', 'new'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-full py-2 text-sm font-semibold', mode === m ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft')}
            >
              {m === 'saved' ? A.saved : A.new}
            </button>
          ))}
        </div>
      )}

      {mode === 'saved' ? (
        <div role="radiogroup" aria-label={A.saved} className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <label
              key={a.id}
              className={cn(
                'flex cursor-pointer gap-3 rounded-2xl border-2 bg-white/80 p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
                savedId === a.id ? 'border-saffron' : 'border-line hover:border-gold',
              )}
            >
              <input type="radio" name="ap-saved" className="sr-only" checked={savedId === a.id} onChange={() => setSavedId(a.id)} />
              <Home className={cn('mt-0.5 h-5 w-5 shrink-0', savedId === a.id ? 'text-saffron' : 'text-muted')} aria-hidden />
              <span className="text-sm">
                <span className="block font-semibold text-sandalwood">
                  {a.label} {a.is_default && <span className="badge ml-1 bg-sand text-gold-deep">{A.default}</span>}
                </span>
                <span className="block text-sandalwood-soft">
                  {a.address_line}, {a.locality}, {a.city} – {a.pincode}
                </span>
                <span className="block text-muted">
                  {a.contact_name} · {a.contact_phone}
                </span>
              </span>
            </label>
          ))}
          {phoneHint && <div className="sm:col-span-2">{hintLine()}</div>}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="surface flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p className="font-semibold text-sandalwood">
                {A.pin} {requireLocation ? '' : <span className="font-normal text-muted">{t.common.optionalParen}</span>}
              </p>
              {form.lat != null && form.lng != null ? (
                <p className="inline-flex items-center gap-1 text-success">
                  <BadgeCheck className="h-4 w-4" aria-hidden /> {fmt(A.pinned, { lat: form.lat.toFixed(5), lng: form.lng.toFixed(5) })}
                </p>
              ) : (
                <p className="text-muted">{requireLocation ? A.required : A.pinOptional}</p>
              )}
              {geo.state.status === 'error' && <p className="mt-1 text-danger">{t.geo[geo.state.code]}</p>}
            </div>
            <button type="button" className="btn-outline btn-sm" onClick={pin} disabled={geo.state.status === 'locating'}>
              {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />}
              {form.lat != null ? A.repin : A.useLocation}
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('contact_name', A.contactName, { autoComplete: 'name' })}
            {field(
              'contact_phone',
              A.contactPhone,
              { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', placeholder: A.phonePlaceholder },
              (v) => v.replace(/[^\d+ ]/g, ''),
              phoneHint ? hintLine('ap-contact_phone-hint') : undefined,
            )}
            <div className="sm:col-span-2">{field('address_line', A.line, { autoComplete: 'street-address' })}</div>
            {field('locality', A.locality, { autoComplete: 'address-level3' })}
            {field('city', A.city, { autoComplete: 'address-level2' })}
            {field('pincode', A.pincode, { inputMode: 'numeric', autoComplete: 'postal-code' }, (v) => v.replace(/\D/g, '').slice(0, 6))}
            {field('label', A.label, { placeholder: A.labelPlaceholder })}
          </div>
          <label className={cn('flex items-center gap-2 text-sm font-medium', form.lat == null ? 'text-muted' : 'text-sandalwood')}>
            <input
              type="checkbox"
              checked={save && form.lat != null}
              disabled={form.lat == null}
              onChange={(e) => setSave(e.target.checked)}
              className="h-4 w-4 accent-saffron"
            />
            {A.saveForNext}
            {form.lat == null ? ` ${A.savePinFirst}` : ''}
          </label>
        </div>
      )}
    </div>
  );

  return { address, validate, persist, element };
}
