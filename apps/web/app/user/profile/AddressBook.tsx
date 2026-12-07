'use client';

import { useState, type FormEvent } from 'react';
import { BadgeCheck, Home, LocateFixed, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { friendlyError, isValidPincode, normalizeIndianMobile, type Address } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useGeolocation } from '@/lib/geo';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';

type Draft = Omit<Address, 'id' | 'user_id' | 'created_at' | 'is_default' | 'lat' | 'lng'> & { lat: number | null; lng: number | null };

const EMPTY: Draft = { label: 'Home', contact_name: '', contact_phone: '', address_line: '', locality: '', city: '', pincode: '', lat: null, lng: null };

export function AddressBook({ userId, initial }: { userId: string; initial: Address[] }) {
  const supabase = createClient();
  const [list, setList] = useState<Address[]>(initial);
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const geo = useGeolocation();

  async function reload() {
    const { data } = await supabase.from('addresses').select('*').eq('user_id', userId).order('is_default', { ascending: false }).order('created_at', { ascending: false });
    setList((data ?? []) as Address[]);
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setFormError(null);
    if (d.lat === null || d.lng === null) return setFormError('Pin the location with “Use my current location”.');
    const phone = normalizeIndianMobile(d.contact_phone);
    if (d.contact_name.trim().length < 2) return setFormError('Enter the contact name.');
    if (!phone) return setFormError('Enter a valid 10-digit mobile number.');
    if (d.address_line.trim().length < 5) return setFormError('Enter the house / flat and street.');
    if (d.locality.trim().length < 2 || d.city.trim().length < 2) return setFormError('Enter the locality and city.');
    if (!isValidPincode(d.pincode)) return setFormError('Enter a valid 6-digit pincode.');
    const row = {
      label: d.label.trim() || 'Home',
      contact_name: d.contact_name.trim(),
      contact_phone: phone,
      address_line: d.address_line.trim(),
      locality: d.locality.trim(),
      city: d.city.trim(),
      pincode: d.pincode.trim(),
      lat: d.lat,
      lng: d.lng,
    };
    setBusy('save');
    const { error: err } = editing.id
      ? await supabase.from('addresses').update(row).eq('id', editing.id)
      : await supabase.from('addresses').insert({ ...row, user_id: userId, is_default: list.length === 0 });
    setBusy(null);
    if (err) return setFormError(friendlyError(err));
    setEditing(null);
    await reload();
  }

  async function remove(a: Address) {
    if (!window.confirm(`Delete the address “${a.label}”?`)) return;
    setBusy(a.id);
    setError(null);
    const { error: err } = await supabase.from('addresses').delete().eq('id', a.id);
    if (!err && a.is_default) {
      const next = list.find((x) => x.id !== a.id);
      if (next) await supabase.from('addresses').update({ is_default: true }).eq('id', next.id);
    }
    setBusy(null);
    if (err) return setError(friendlyError(err));
    await reload();
  }

  async function makeDefault(a: Address) {
    setBusy(a.id);
    setError(null);
    const { error: e1 } = await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId).neq('id', a.id);
    const { error: e2 } = e1 ? { error: e1 } : await supabase.from('addresses').update({ is_default: true }).eq('id', a.id);
    setBusy(null);
    if (e2) return setError(friendlyError(e2));
    await reload();
  }

  async function pin() {
    const pt = await geo.locate();
    if (pt) setEditing((ed) => (ed ? { ...ed, draft: { ...ed.draft, lat: pt.lat, lng: pt.lng } } : ed));
  }

  const field = (key: keyof Draft, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    editing && (
      <div>
        <label htmlFor={`ad-${key}`} className="label">
          {label}
        </label>
        <input
          id={`ad-${key}`}
          className="input"
          value={String(editing.draft[key] ?? '')}
          onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, [key]: e.target.value } })}
          {...extra}
        />
      </div>
    );

  return (
    <section aria-labelledby="addr-h">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="addr-h" className="text-xl font-bold">
          Saved addresses
        </h2>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => {
            setFormError(null);
            setEditing({ id: null, draft: { ...EMPTY } });
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> Add address
        </button>
      </div>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
      {list.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No saved addresses">Save your home address once and book poojas in a couple of taps.</EmptyState>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className="card flex flex-col p-4">
              <p className="flex items-center gap-2 font-semibold text-sandalwood">
                <Home className="h-4 w-4 text-saffron" aria-hidden /> {a.label}
                {a.is_default && <span className="badge bg-sand text-gold-deep">Default</span>}
              </p>
              <p className="mt-1 text-sm text-sandalwood-soft">
                {a.address_line}, {a.locality}, {a.city} – {a.pincode}
              </p>
              <p className="text-sm text-muted">
                {a.contact_name} · {a.contact_phone}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => {
                    setFormError(null);
                    setEditing({ id: a.id, draft: { ...a } });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </button>
                {!a.is_default && (
                  <button type="button" className="btn-ghost btn-sm" onClick={() => makeDefault(a)} disabled={busy === a.id}>
                    <Star className="h-3.5 w-3.5" aria-hidden /> Make default
                  </button>
                )}
                <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(a)} disabled={busy === a.id}>
                  {busy === a.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit address' : 'Add address'} size="lg">
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div className="surface flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              {editing.draft.lat !== null && editing.draft.lng !== null ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <BadgeCheck className="h-4 w-4" aria-hidden /> Pinned ({editing.draft.lat.toFixed(5)}, {editing.draft.lng.toFixed(5)})
                </span>
              ) : (
                <span className="text-muted">Location pin required</span>
              )}
              <button type="button" className="btn-outline btn-sm" onClick={pin} disabled={geo.state.status === 'locating'}>
                {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />} Use my current location
              </button>
              {geo.state.status === 'error' && <p className="w-full text-danger">{geo.state.message}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field('label', 'Label', { placeholder: 'Home, Office…' })}
              {field('contact_name', 'Contact name', { autoComplete: 'name' })}
              {field('contact_phone', 'Contact mobile', { type: 'tel', inputMode: 'tel' })}
              {field('pincode', 'Pincode', { inputMode: 'numeric', maxLength: 6 })}
              <div className="sm:col-span-2">{field('address_line', 'House / flat, building, street')}</div>
              {field('locality', 'Locality / area')}
              {field('city', 'City')}
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : 'Save address'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
