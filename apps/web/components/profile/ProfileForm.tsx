'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { normalizeIndianMobile } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

/** Edits the only client-writable profile columns: full_name and phone. */
export function ProfileForm({ userId, initial, email }: { userId: string; initial: { full_name: string; phone: string }; email: string | null }) {
  const router = useRouter();
  const { t, err: errText } = useI18n();
  const P = t.profile;
  const [name, setName] = useState(initial.full_name);
  const [phone, setPhone] = useState(initial.phone);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  async function save(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (name.trim().length < 2) return setMsg({ tone: 'error', text: P.errName });
    const normalized = phone.trim() ? normalizeIndianMobile(phone) : null;
    if (phone.trim() && !normalized) return setMsg({ tone: 'error', text: P.errPhone });
    setBusy(true);
    const { error } = await createClient().from('profiles').update({ full_name: name.trim(), phone: normalized }).eq('id', userId);
    setBusy(false);
    if (error) return setMsg({ tone: 'error', text: errText(error) });
    setMsg({ tone: 'success', text: P.saved });
    router.refresh();
  }

  return (
    <form onSubmit={save} className="card-arch px-5 pt-7 pb-6 sm:px-7" noValidate>
      <h2 className="text-xl font-bold">{P.personal}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pf-name" className="label">
            {P.fullName}
          </label>
          <input id="pf-name" className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
        </div>
        <div>
          <label htmlFor="pf-phone" className="label">
            {P.mobile}
          </label>
          <input
            id="pf-phone"
            className="input"
            type="tel"
            inputMode="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d+ ]/g, ''))}
            autoComplete="tel-national"
            placeholder={t.address.phonePlaceholder}
          />
        </div>
        {email && (
          <div className="sm:col-span-2">
            <p className="label">{P.email}</p>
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
        {busy ? <Spinner label={t.common.saving} /> : P.saveChanges}
      </button>
    </form>
  );
}
