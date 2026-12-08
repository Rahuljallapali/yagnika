'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ShieldCheck } from 'lucide-react';
import { normalizeIndianMobile } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { AvatarUpload } from '@/components/media/AvatarUpload';

/** Edits the client-writable profile columns: full_name, phone and the profile photo (avatar_url). */
export function ProfileForm({
  userId,
  initial,
  email,
  avatarUrl,
}: {
  userId: string;
  initial: { full_name: string; phone: string };
  email: string | null;
  avatarUrl: string | null;
}) {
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
    <div className="card-arch px-5 pt-7 pb-6 sm:px-7">
      <h2 className="text-xl font-bold">{P.personal}</h2>
      <div className="mt-4">
        <p className="label">{P.photo}</p>
        <AvatarUpload userId={userId} name={name || initial.full_name} initialUrl={avatarUrl} hint={P.photoHint} />
      </div>
      <form onSubmit={save} className="mt-6 border-t border-dashed border-line pt-5" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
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
              aria-describedby="pf-phone-hint"
            />
            <p id="pf-phone-hint" className="hint flex items-start gap-1">
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-success" aria-hidden /> {P.mobileHint}
            </p>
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
    </div>
  );
}
