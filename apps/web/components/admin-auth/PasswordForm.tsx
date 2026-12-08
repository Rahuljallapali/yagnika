'use client';

import { useState } from 'react';
import { Check, Eye, EyeOff, X } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { authErrorMessage, PASSWORD_RULES, passwordStrength } from './rules';

/** Set or change the signed-in staff member's password (new + confirm, live rule checklist). */
export function PasswordForm({ email, submitLabel, onDone }: { email: string; submitLabel: string; onDone: () => void }) {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const strength = passwordStrength(pw);
  const allOk = PASSWORD_RULES.every((r) => r.test(pw));

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!allOk) return setError('The password doesn’t meet all the rules below yet.');
    if (email && pw.toLowerCase().includes(email.split('@')[0].toLowerCase())) return setError('Don’t use your email name in the password.');
    if (pw !== confirm) return setError('The two passwords don’t match.');
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (err) return setError(authErrorMessage(err));
    setPw('');
    setConfirm('');
    onDone();
  }

  return (
    <form onSubmit={save} className="max-w-md space-y-4" noValidate>
      {/* lets password managers save the login against the right account */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />
      <div>
        <label htmlFor="pw-new" className="label">
          New password
        </label>
        <div className="relative">
          <input
            id="pw-new"
            type={show ? 'text' : 'password'}
            className="input pr-11"
            autoComplete="new-password"
            value={pw}
            onChange={(e) => setPw(e.target.value)}
            aria-describedby="pw-rules"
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
        {pw && (
          <div className="mt-2 flex items-center gap-2" aria-live="polite">
            <div className="flex flex-1 gap-1" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < strength.score ? (strength.score >= 3 ? 'bg-success' : strength.score === 2 ? 'bg-marigold' : 'bg-danger') : 'bg-line')} />
              ))}
            </div>
            <span className="text-xs font-semibold text-sandalwood-soft">{strength.label}</span>
          </div>
        )}
        <ul id="pw-rules" className="mt-2 space-y-0.5 text-xs">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(pw);
            return (
              <li key={r.key} className={cn('flex items-center gap-1.5', ok ? 'text-success' : 'text-muted')}>
                {ok ? <Check className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />} {r.label}
                <span className="sr-only">{ok ? '(done)' : '(missing)'}</span>
              </li>
            );
          })}
          <li className="text-muted">Tip: a few unrelated words with a number, e.g. “Mango-River-Lamp-42”, is long and easy to remember.</li>
        </ul>
      </div>
      <div>
        <label htmlFor="pw-confirm" className="label">
          Confirm new password
        </label>
        <input id="pw-confirm" type={show ? 'text' : 'password'} className="input" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        {confirm && pw !== confirm && <p className="hint text-danger">Doesn’t match yet.</p>}
      </div>
      {error && <Alert tone="error">{error}</Alert>}
      <button type="submit" className="btn-primary" disabled={busy}>
        {busy && <Spinner />} {submitLabel}
      </button>
    </form>
  );
}
