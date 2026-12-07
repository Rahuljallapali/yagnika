'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { friendlyError, normalizeIndianMobile } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

/** Edits the only client-writable profile columns: full_name and phone. */
export function ProfileForm({ userId, initial, email }: { userId: string; initial: { full_name: string; phone: string }; email: string | null }) {
  const router = useRouter();
  const [name, setName] = useState(initial.full_name);
  const [phone, setPhone] = useState(initial.phone);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (name.trim().length < 2) return setMsg({ tone: 'error', text: 'Please enter your full name.' });
    const normalized = phone.trim() ? normalizeIndianMobile(phone) : null;
    if (phone.trim() && !normalized) return setMsg({ tone: 'error', text: 'Please enter a valid 10-digit mobile number.' });
    setBusy(true);
    const { error } = await createClient().from('profiles').update({ full_name: name.trim(), phone: normalized }).eq('id', userId);
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: friendlyError(error) });
    setMsg({ tone: 'success', text: 'Profile saved.' });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card-arch px-5 pt-7 pb-6 sm:px-7" noValidate>
      <h2 className="text-xl font-bold">Personal details</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pf-name" className="label">
            Full name
          </label>
          <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="pf-phone" className="label">
            Mobile number
          </label>
          <input
            id="pf-phone"
            className="input"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+ ]/g, ''))}
            autoComplete="tel-national"
            placeholder="10-digit mobile"
          />
        </div>
        {email && (
          <div className="sm:col-span-2">
            <p className="label">Email</p>
            <p className="text-sm text-sandalwood-soft">{email}</p>
          </div>
        )}
      </div>
      {msg && (
        <Alert tone={msg.tone} className="mt-4">
          {msg.text}
        </Alert>
      )}
      <button type="submit" className="btn-primary mt-5" disabled={busy}>
        {busy ? <Spinner label="Saving…" /> : 'Save changes'}
      </button>
    </form>
  );
}
