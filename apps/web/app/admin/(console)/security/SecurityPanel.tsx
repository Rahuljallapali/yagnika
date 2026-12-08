'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { KeyRound, LogOut, Plus, ShieldAlert, ShieldCheck, Smartphone, Trash2 } from 'lucide-react';
import { formatDateTimeIST } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { ADMIN_LOGIN } from '@/lib/roles';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';
import { TotpEnroll } from '@/components/admin-auth/TotpEnroll';
import { PasswordForm } from '@/components/admin-auth/PasswordForm';
import { authErrorMessage, RECOVERY_SQL } from '@/components/admin-auth/rules';

type Device = { id: string; name: string; added: string };
type Notice = { tone: 'success' | 'error' | 'info'; text: string } | null;

async function fetchDevices(): Promise<Device[] | { error: string }> {
  const { data, error } = await createClient().auth.mfa.listFactors();
  if (error) return { error: authErrorMessage(error) };
  return (data?.all ?? [])
    .filter((f) => f.factor_type === 'totp' && f.status === 'verified')
    .map((f) => ({ id: f.id, name: f.friendly_name || 'Authenticator', added: f.created_at }))
    .sort((a, b) => a.added.localeCompare(b.added));
}

export function SecurityPanel({ email, aal, mfaRequired, hasPassword }: { email: string; aal: 'aal1' | 'aal2'; mfaRequired: boolean; hasPassword: boolean }) {
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<Device | null>(null);
  const [busy, setBusy] = useState(false);
  const [pwSet, setPwSet] = useState(hasPassword);
  const [pwOpen, setPwOpen] = useState(false);
  const verified = aal === 'aal2';

  const apply = useCallback((r: Device[] | { error: string }) => {
    if ('error' in r) {
      setNotice({ tone: 'error', text: r.error });
      setDevices([]);
    } else setDevices(r);
  }, []);
  const reload = useCallback(() => fetchDevices().then(apply), [apply]);

  useEffect(() => {
    let live = true;
    fetchDevices().then((r) => {
      if (live) apply(r);
    });
    return () => {
      live = false;
    };
  }, [apply]);

  const isLast = (devices?.length ?? 0) <= 1;
  const lockedLast = mfaRequired && isLast;

  async function remove() {
    if (!removing) return;
    setBusy(true);
    const supabase = createClient();
    const { error } = await supabase.auth.mfa.unenroll({ factorId: removing.id });
    if (!error) await supabase.auth.refreshSession();
    setBusy(false);
    if (error) {
      setNotice({ tone: 'error', text: authErrorMessage(error) });
      setRemoving(null);
      return;
    }
    setNotice({ tone: 'success', text: `Removed “${removing.name}”. Codes from that device no longer work.` });
    setRemoving(null);
    await reload();
  }

  async function signOutOthers() {
    setBusy(true);
    const { error } = await createClient().auth.signOut({ scope: 'others' });
    setBusy(false);
    setNotice(error ? { tone: 'error', text: authErrorMessage(error) } : { tone: 'success', text: 'Signed out of every other browser and device. This one stays signed in.' });
  }

  return (
    <div className="mt-6 space-y-6">
      {notice && (
        <Alert tone={notice.tone} className="max-w-3xl">
          {notice.text}
        </Alert>
      )}

      <section className="card p-5" aria-labelledby="sec-session">
        <h2 id="sec-session" className="flex items-center gap-2 text-lg font-bold">
          {verified ? <ShieldCheck className="h-5 w-5 text-success" aria-hidden /> : <ShieldAlert className="h-5 w-5 text-saffron-dark" aria-hidden />} This session
        </h2>
        <p className="mt-1 text-sm text-sandalwood-soft">
          {verified ? (
            <>
              Signed in as <strong>{email}</strong> with your password or email code <strong>and</strong> the authenticator app ✓
            </>
          ) : (
            <>
              Signed in as <strong>{email}</strong> without the authenticator step.{' '}
              {mfaRequired ? 'Admin features need the authenticator step.' : 'That is allowed only because the authenticator step is switched off for this (local) project.'}
            </>
          )}
        </p>
        <p className="mt-2 text-xs text-muted">
          Authenticator step required for admin access: <strong>{mfaRequired ? 'Yes' : 'No (local demo only)'}</strong>. It is controlled by{' '}
          <code className="font-mono">platform_settings.admin_mfa_required</code> in the database and should always stay on for the live site.
        </p>
      </section>

      <section className="card p-5" aria-labelledby="sec-devices">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sec-devices" className="flex items-center gap-2 text-lg font-bold">
            <Smartphone className="h-5 w-5 text-saffron" aria-hidden /> Authenticator devices
          </h2>
          {devices && devices.length > 0 && verified && (
            <button type="button" className="btn-outline btn-sm" onClick={() => setAdding(true)}>
              <Plus className="h-4 w-4" aria-hidden /> Add another device
            </button>
          )}
        </div>
        {devices === null ? (
          <p className="mt-3 text-sm text-muted">
            <Spinner label="Loading devices…" />
          </p>
        ) : devices.length === 0 ? (
          <div className="mt-3 space-y-3 text-sm text-sandalwood-soft">
            <p>No authenticator app yet. Add one so your account needs your phone as well as your password.</p>
            <Link href="/admin/security/setup?next=/admin/security" className="btn-primary btn-sm">
              <Plus className="h-4 w-4" aria-hidden /> Set up an authenticator app
            </Link>
          </div>
        ) : (
          <>
            <ul className="mt-3 divide-y divide-line rounded-xl border border-line bg-white/70">
              {devices.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <div>
                    <p className="font-semibold text-sandalwood">{d.name}</p>
                    <p className="text-xs text-muted">Added {formatDateTimeIST(d.added)}</p>
                  </div>
                  <span title={lockedLast ? 'Add another device first — admin sign-in needs at least one authenticator.' : undefined} className="inline-flex">
                    <button
                      type="button"
                      className="btn-ghost btn-sm text-danger"
                      onClick={() => setRemoving(d)}
                      disabled={lockedLast || !verified}
                      aria-label={`Remove ${d.name}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden /> Remove
                    </button>
                  </span>
                </li>
              ))}
            </ul>
            {!verified && (
              <p className="mt-2 text-xs text-muted">
                To add or remove devices,{' '}
                <Link href={`${ADMIN_LOGIN}?next=/admin/security`} className="font-semibold text-saffron hover:underline">
                  verify with your authenticator
                </Link>{' '}
                first.
              </p>
            )}
            {lockedLast && verified && (
              <p className="mt-2 text-xs text-muted">You can’t remove your only device while the authenticator step is required. Add another device first, then remove this one.</p>
            )}
            {devices.length === 1 && verified && (
              <Alert tone="warning" className="mt-3">
                Only one device. If this phone is lost there are no recovery codes — add a backup device (a spare phone or tablet) now.
              </Alert>
            )}
          </>
        )}
      </section>

      <section className="card p-5" aria-labelledby="sec-password">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sec-password" className="flex items-center gap-2 text-lg font-bold">
            <KeyRound className="h-5 w-5 text-saffron" aria-hidden /> Password
          </h2>
          {!pwOpen && (
            <button type="button" className="btn-outline btn-sm" onClick={() => setPwOpen(true)} disabled={mfaRequired && !verified}>
              {pwSet ? 'Change password' : 'Set a password'}
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-sandalwood-soft">
          {pwSet ? 'You sign in at /admin/login with your email and password, then the authenticator code.' : 'No password yet — you sign in with an email code. Set one to use /admin/login.'}
        </p>
        {pwOpen && (
          <div className="mt-4">
            <PasswordForm
              email={email}
              submitLabel={pwSet ? 'Change password' : 'Save password'}
              onDone={() => {
                setPwSet(true);
                setPwOpen(false);
                setNotice({ tone: 'success', text: 'Password saved. Use it the next time you sign in.' });
              }}
            />
            <button type="button" className="btn-ghost btn-sm mt-2" onClick={() => setPwOpen(false)}>
              Cancel
            </button>
          </div>
        )}
      </section>

      <section className="card p-5" aria-labelledby="sec-sessions">
        <h2 id="sec-sessions" className="flex items-center gap-2 text-lg font-bold">
          <LogOut className="h-5 w-5 text-saffron" aria-hidden /> Other sessions
        </h2>
        <p className="mt-1 text-sm text-sandalwood-soft">Signed in on a shared or lost computer? Sign out everywhere else — this browser stays signed in.</p>
        <button type="button" className="btn-outline btn-sm mt-3" onClick={signOutOthers} disabled={busy}>
          {busy ? <Spinner /> : <LogOut className="h-4 w-4" aria-hidden />} Sign out of other sessions
        </button>
      </section>

      <details className="rounded-2xl border border-line bg-sand/40 px-5 py-4 text-sm text-sandalwood-soft">
        <summary className="cursor-pointer font-semibold text-sandalwood">Lost every device?</summary>
        <p className="mt-2">The Supabase project owner can remove your authenticators in the Supabase dashboard (SQL Editor):</p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-white p-3 font-mono text-xs text-sandalwood">{RECOVERY_SQL(email)}</pre>
        <p className="mt-2">Then sign in with your password and set up a new authenticator.</p>
      </details>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add another device" size="lg">
        {adding && (
          <TotpEnroll
            defaultName={`Device ${(devices?.length ?? 0) + 1}`}
            submitLabel="Add device"
            onVerified={(name) => {
              setAdding(false);
              setNotice({ tone: 'success', text: `Added “${name}”. Either device can now be used to sign in.` });
              void reload();
            }}
            onCancel={() => setAdding(false)}
          />
        )}
      </Modal>

      <Modal
        open={!!removing}
        onClose={() => setRemoving(null)}
        title={removing ? `Remove “${removing.name}”?` : 'Remove device'}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setRemoving(null)}>
              Cancel
            </button>
            <button type="button" className="btn-secondary" onClick={remove} disabled={busy}>
              {busy ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />} Remove device
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">Codes from this device will stop working immediately. Also delete the “Yagnika” entry in that device’s authenticator app.</p>
      </Modal>
    </div>
  );
}
