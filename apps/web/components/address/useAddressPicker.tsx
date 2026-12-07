'use client';

import { useMemo, useState } from 'react';
import { BadgeCheck, Home, LocateFixed } from 'lucide-react';
import { friendlyError, isValidPincode, normalizeIndianMobile, type Address } from '@yagnika/shared';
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

export function validateAddress(a: AddressValue, requireLocation: boolean): string | null {
  if (requireLocation && (a.lat === null || a.lng === null)) return 'Pin the location with “Use my current location” (or pick a saved address).';
  if (a.contact_name.trim().length < 2) return 'Please enter the contact person’s name.';
  if (!normalizeIndianMobile(a.contact_phone)) return 'Please enter a valid 10-digit mobile number.';
  if (a.address_line.trim().length < 5) return 'Please enter the house / flat number and street.';
  if (a.locality.trim().length < 2) return 'Please enter the locality.';
  if (a.city.trim().length < 2) return 'Please enter the city.';
  if (!isValidPincode(a.pincode)) return 'Please enter a valid 6-digit pincode.';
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
}: {
  userId: string;
  initial: Address[];
  defaults: { name: string; phone: string };
  requireLocation?: boolean;
}) {
  const [addresses, setAddresses] = useState<Address[]>(initial);
  const [mode, setMode] = useState<'saved' | 'new'>(initial.length ? 'saved' : 'new');
  const [savedId, setSavedId] = useState<string | null>(initial[0]?.id ?? null);
  const [form, setForm] = useState<AddressValue>({
    label: 'Home',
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

  const validate = () => (address ? validateAddress(address, requireLocation) : 'Please choose a saved address or add a new one.');

  /** Saves a new address when asked to (only possible once it has a GPS pin). Returns an error message or null. */
  async function persist(): Promise<string | null> {
    if (mode !== 'new' || !save || form.lat === null || form.lng === null) return null;
    const { data, error } = await createClient()
      .from('addresses')
      .insert({
        user_id: userId,
        label: form.label.trim() || 'Home',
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
    if (error) return `Could not save the address: ${friendlyError(error)}`;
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

  const field = (key: keyof AddressValue, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, transform?: (v: string) => string) => (
    <div>
      <label htmlFor={`ap-${key}`} className="label">
        {label}
      </label>
      <input
        id={`ap-${key}`}
        className="input"
        value={String(form[key] ?? '')}
        onChange={(e) => setForm({ ...form, [key]: transform ? transform(e.target.value) : e.target.value })}
        {...extra}
      />
    </div>
  );

  const element = (
    <div className="space-y-4">
      {addresses.length > 0 && (
        <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1 sm:max-w-sm" role="tablist" aria-label="Address source">
          {(['saved', 'new'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              type="button"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={cn('rounded-full py-2 text-sm font-semibold', mode === m ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft')}
            >
              {m === 'saved' ? 'Saved addresses' : 'New address'}
            </button>
          ))}
        </div>
      )}

      {mode === 'saved' ? (
        <div role="radiogroup" aria-label="Saved addresses" className="grid gap-3 sm:grid-cols-2">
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
                  {a.label} {a.is_default && <span className="badge ml-1 bg-sand text-gold-deep">Default</span>}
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
        </div>
      ) : (
        <div className="space-y-4">
          <div className="surface flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
            <div>
              <p className="font-semibold text-sandalwood">Location pin {requireLocation ? '' : <span className="font-normal text-muted">(optional)</span>}</p>
              {form.lat != null && form.lng != null ? (
                <p className="inline-flex items-center gap-1 text-success">
                  <BadgeCheck className="h-4 w-4" aria-hidden /> Pinned ({form.lat.toFixed(5)}, {form.lng.toFixed(5)})
                </p>
              ) : (
                <p className="text-muted">{requireLocation ? 'Required.' : 'Helps the delivery partner find you. Needed to save the address.'}</p>
              )}
              {geo.state.status === 'error' && <p className="mt-1 text-danger">{geo.state.message}</p>}
            </div>
            <button type="button" className="btn-outline btn-sm" onClick={pin} disabled={geo.state.status === 'locating'}>
              {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />}
              {form.lat != null ? 'Re-pin location' : 'Use my current location'}
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {field('contact_name', 'Contact name', { autoComplete: 'name' })}
            {field('contact_phone', 'Contact mobile', { type: 'tel', inputMode: 'tel', autoComplete: 'tel-national', placeholder: '10-digit mobile' }, (v) => v.replace(/[^\d+ ]/g, ''))}
            <div className="sm:col-span-2">{field('address_line', 'House / flat, building, street', { autoComplete: 'street-address' })}</div>
            {field('locality', 'Locality / area', { autoComplete: 'address-level3' })}
            {field('city', 'City', { autoComplete: 'address-level2' })}
            {field('pincode', 'Pincode', { inputMode: 'numeric', autoComplete: 'postal-code' }, (v) => v.replace(/\D/g, '').slice(0, 6))}
            {field('label', 'Save as (label)', { placeholder: 'Home, Office, Parents…' })}
          </div>
          <label className={cn('flex items-center gap-2 text-sm font-medium', form.lat == null ? 'text-muted' : 'text-sandalwood')}>
            <input
              type="checkbox"
              checked={save && form.lat != null}
              disabled={form.lat == null}
              onChange={(e) => setSave(e.target.checked)}
              className="h-4 w-4 accent-saffron"
            />
            Save this address for next time{form.lat == null ? ' (pin the location first)' : ''}
          </label>
        </div>
      )}
    </div>
  );

  return { address, validate, persist, element };
}
