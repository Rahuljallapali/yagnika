'use client';

import { useState, type FormEvent } from 'react';
import { BadgeCheck, Home, LocateFixed, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import { normalizeIndianMobile, type Address } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { validateAddress } from '@/components/address/useAddressPicker';
import { createClient } from '@/lib/supabase/client';
import { useGeolocation } from '@/lib/geo';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';

type Draft = Omit<Address, 'id' | 'user_id' | 'created_at' | 'is_default' | 'lat' | 'lng'> & { lat: number | null; lng: number | null };

const EMPTY: Draft = { label: '', contact_name: '', contact_phone: '', address_line: '', locality: '', city: '', pincode: '', lat: null, lng: null };

export function AddressBook({ userId, initial }: { userId: string; initial: Address[] }) {
  const supabase = createClient();
  const { t, fmt, err: errText } = useI18n();
  const A = t.address;
  const B = A.book;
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
    const problem = validateAddress(d, true, A);
    if (problem) return setFormError(problem);
    const phone = normalizeIndianMobile(d.contact_phone);
    const row = {
      label: d.label.trim() || A.homeLabel,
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
    if (err) return setFormError(errText(err));
    setEditing(null);
    await reload();
  }

  async function remove(a: Address) {
    if (!window.confirm(fmt(B.confirmDelete, { label: a.label }))) return;
    setBusy(a.id);
    setError(null);
    const { error: err } = await supabase.from('addresses').delete().eq('id', a.id);
    if (!err && a.is_default) {
      const next = list.find((x) => x.id !== a.id);
      if (next) await supabase.from('addresses').update({ is_default: true }).eq('id', next.id);
    }
    setBusy(null);
    if (err) return setError(errText(err));
    await reload();
  }

  async function makeDefault(a: Address) {
    setBusy(a.id);
    setError(null);
    const { error: e1 } = await supabase.from('addresses').update({ is_default: false }).eq('user_id', userId).neq('id', a.id);
    const { error: e2 } = e1 ? { error: e1 } : await supabase.from('addresses').update({ is_default: true }).eq('id', a.id);
    setBusy(null);
    if (e2) return setError(errText(e2));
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
          {B.title}
        </h2>
        <button
          type="button"
          className="btn-outline btn-sm"
          onClick={() => {
            setFormError(null);
            setEditing({ id: null, draft: { ...EMPTY, label: A.homeLabel } });
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> {B.add}
        </button>
      </div>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
      {list.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={B.emptyTitle}>{B.emptyText}</EmptyState>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {list.map((a) => (
            <li key={a.id} className="card flex flex-col p-4">
              <p className="flex items-center gap-2 font-semibold text-sandalwood">
                <Home className="h-4 w-4 text-saffron" aria-hidden /> {a.label}
                {a.is_default && <span className="badge bg-sand text-gold-deep">{A.default}</span>}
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
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> {t.common.edit}
                </button>
                {!a.is_default && (
                  <button type="button" className="btn-ghost btn-sm" onClick={() => makeDefault(a)} disabled={busy === a.id}>
                    <Star className="h-3.5 w-3.5" aria-hidden /> {B.makeDefault}
                  </button>
                )}
                <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(a)} disabled={busy === a.id}>
                  {busy === a.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} {t.common.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? B.editTitle : B.addTitle} size="lg">
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div className="surface flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
              {editing.draft.lat !== null && editing.draft.lng !== null ? (
                <span className="inline-flex items-center gap-1 text-success">
                  <BadgeCheck className="h-4 w-4" aria-hidden /> {fmt(A.pinned, { lat: editing.draft.lat.toFixed(5), lng: editing.draft.lng.toFixed(5) })}
                </span>
              ) : (
                <span className="text-muted">{B.pinRequired}</span>
              )}
              <button type="button" className="btn-outline btn-sm" onClick={pin} disabled={geo.state.status === 'locating'}>
                {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />} {A.useLocation}
              </button>
              {geo.state.status === 'error' && <p className="w-full text-danger">{t.geo[geo.state.code]}</p>}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              {field('label', B.labelField, { placeholder: B.labelPlaceholder })}
              {field('contact_name', A.contactName, { autoComplete: 'name' })}
              {field('contact_phone', A.contactPhone, { type: 'tel', inputMode: 'tel' })}
              {field('pincode', A.pincode, { inputMode: 'numeric', maxLength: 6 })}
              <div className="sm:col-span-2">{field('address_line', A.line)}</div>
              {field('locality', A.locality)}
              {field('city', A.city)}
            </div>
            {formError && <Alert tone="error">{formError}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                {t.common.cancel}
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label={t.common.saving} /> : B.saveAddress}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
