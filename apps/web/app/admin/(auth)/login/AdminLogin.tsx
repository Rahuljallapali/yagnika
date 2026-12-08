'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, ShieldCheck, Smartphone } from 'lucide-react';
import type { AdminSecurity } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { ADMIN_SETUP, adminSecurityRedirect } from '@/lib/roles';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { CodeField } from '@/components/admin-auth/CodeField';
import { authErrorMessage } from '@/components/admin-auth/rules';

type Device = { id: string; name: string };
type Resolved =
  | { kind: 'password'; error?: string }
  | { kind: 'code'; email: string; devices: Device[] }
  | { kind: 'redirect'; to: string }
  | { kind: 'notStaff'; signedOut: boolean };

/** Works out the next step for whoever is (or isn't) signed in. */
async function resolve(next: string, justSignedIn: boolean): Promise<Resolved> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (!session) return { kind: 'password' };
  const { data, error } = await supabase.rpc('my_admin_security');
  if (error || !data) return { kind: 'password', error: 'Could not check your account. Please try again.' };
  const sec = data as AdminSecurity;
  if (!sec.is_admin_role) {
    // Devotees and Pandits never get a password, but an account could have one — don't leave it signed in here.
    if (justSignedIn) await supabase.auth.signOut();
    return { kind: 'notStaff', signedOut: justSignedIn };
  }
  if (sec.aal === 'aal1' && sec.verified_factors > 0) {
    const { data: f } = await supabase.auth.mfa.listFactors();
    const devices = (f?.totp ?? []).filter((x) => x.status === 'verified').map((x) => ({ id: x.id, name: x.friendly_name || 'Authenticator' }));
    if (devices.length) return { kind: 'code', email: session.user.email ?? '', devices };
  }
  const gate = adminSecurityRedirect(sec, next);
  if (gate?.startsWith(ADMIN_SETUP)) return { kind: 'redirect', to: gate };
  return { kind: 'redirect', to: next };
}

export function AdminLogin({ next }: { next: string }) {
  const [state, setState] = useState<Resolved | null>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const codeRef = useRef<HTMLInputElement>(null);

  const apply = useCallback((r: Resolved) => {
    if (r.kind === 'redirect') {
      // Full navigation so the console renders with the upgraded session cookies.
      window.location.assign(r.to);
      return;
    }
    if (r.kind === 'password' && r.error) setError(r.error);
    if (r.kind === 'code') setDeviceId(r.devices[0].id);
    setState(r);
  }, []);

  useEffect(() => {
    let live = true;
    resolve(next, false).then((r) => {
      if (live) apply(r);
    });
    return () => {
      live = false;
    };
  }, [next, apply]);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Enter your email and password.');
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setBusy(false);
      return setError(authErrorMessage(err));
    }
    const r = await resolve(next, true);
    setBusy(false);
    setPassword('');
    apply(r);
  }

  async function verify(value = code) {
    if (!deviceId || value.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().auth.mfa.challengeAndVerify({ factorId: deviceId, code: value });
    if (err) {
      setBusy(false);
      setError(authErrorMessage(err));
      setCode('');
      codeRef.current?.focus();
      return;
    }
    window.location.assign(next);
  }

  async function switchAccount() {
    setBusy(true);
    await createClient().auth.signOut();
    setBusy(false);
    setError(null);
    setCode('');
    setState({ kind: 'password' });
  }

  const header = (Icon: typeof LockKeyhole, title: string, sub: string) => (
    <div className="text-center">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-linear-to-br from-saffron to-vermilion text-white shadow">
        <Icon className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-4 text-2xl font-bold">{title}</h1>
      <p className="mt-1 text-sm text-sandalwood-soft">{sub}</p>
    </div>
  );

  if (!state) {
    return (
      <div className="card-arch px-6 pt-10 pb-8 text-center">
        <Spinner label="Checking your sign-in…" />
      </div>
    );
  }

  if (state.kind === 'notStaff') {
    return (
      <div className="card-arch space-y-5 px-6 pt-10 pb-8">
        {header(LockKeyhole, 'This sign-in is for Yagnika staff', 'Devotees and Pandits sign in with a one-time code sent to their email or phone.')}
        {state.signedOut && <Alert tone="info">You have been signed out of this page.</Alert>}
        <Link href="/login" className="btn-primary w-full">
          Go to the devotee &amp; Pandit sign-in <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
        {!state.signedOut && (
          <button type="button" className="btn-ghost w-full" onClick={switchAccount} disabled={busy}>
            Sign out and use a staff account
          </button>
        )}
      </div>
    );
  }

  if (state.kind === 'code') {
    return (
      <div className="card-arch space-y-5 px-6 pt-10 pb-8">
        {header(ShieldCheck, 'Enter your authenticator code', `Open your authenticator app and enter the 6-digit code for Yagnika${state.email ? ` (${state.email})` : ''}.`)}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
          className="space-y-4"
          noValidate
        >
          {state.devices.length > 1 && (
            <div>
              <label htmlFor="mfa-device" className="label">
                Device
              </label>
              <select id="mfa-device" className="input" value={deviceId ?? ''} onChange={(e) => setDeviceId(e.target.value)}>
                {state.devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label htmlFor="mfa-code" className="label">
              6-digit code
            </label>
            <CodeField id="mfa-code" ref={codeRef} value={code} onChange={setCode} onComplete={(v) => void verify(v)} disabled={busy} invalid={!!error} autoFocus describedBy="mfa-hint" />
            <p id="mfa-hint" className="hint flex items-center gap-1">
              <Smartphone className="h-3.5 w-3.5" aria-hidden /> The code changes every 30 seconds.
            </p>
          </div>
          {error && <Alert tone="error">{error}</Alert>}
          <button type="submit" className="btn-primary w-full" disabled={busy || code.length !== 6}>
            {busy ? <Spinner label="Checking…" /> : 'Verify and continue'}
          </button>
        </form>
        <details className="text-sm text-sandalwood-soft">
          <summary className="cursor-pointer font-semibold text-sandalwood">Lost your phone?</summary>
          <p className="mt-2">
            Use another device you added as a backup. If you have none, ask the Yagnika project owner to reset your authenticator — then sign in again and set up a new one.
          </p>
        </details>
        <button type="button" className="btn-ghost w-full" onClick={switchAccount} disabled={busy}>
          Use a different account
        </button>
      </div>
    );
  }

  // password step (state.kind === 'password'; redirects never render)
  return (
    <div className="card-arch space-y-6 px-6 pt-10 pb-8">
      {header(LockKeyhole, 'Staff sign-in', 'For the Yagnika team. You will also need the authenticator app on your phone.')}
      <form onSubmit={signIn} className="space-y-4" noValidate>
        <div>
          <label htmlFor="staff-email" className="label">
            Email
          </label>
          <input id="staff-email" type="email" className="input" autoComplete="username" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <label htmlFor="staff-password" className="label">
            Password
          </label>
          <div className="relative">
            <input
              id="staff-password"
              type={show ? 'text' : 'password'}
              className="input pr-11"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-muted hover:text-sandalwood"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? 'Hide password' : 'Show password'}
            >
              {show ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            </button>
          </div>
        </div>
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          {busy ? <Spinner label="Signing in…" /> : 'Sign in'}
        </button>
      </form>
      <p className="text-center text-xs text-muted">
        No password yet? Sign in once with the{' '}
        <Link href="/login?next=/admin" className="font-semibold text-saffron hover:underline">
          email code
        </Link>{' '}
        and you will be asked to set up the authenticator app and a password.
      </p>
      <p className="border-t border-line pt-4 text-center text-sm">
        <Link href="/login" className="font-semibold text-saffron hover:underline">
          Devotee or Pandit? Sign in here
        </Link>
      </p>
    </div>
  );
}
