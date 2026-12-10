'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, Smartphone } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { homeForRole } from '@/lib/roles';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { LegalAgree } from '@/components/legal/LegalAgree';
import type { UserRole } from '@yagnika/shared';

type Method = 'email' | 'phone';

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

function isSmsUnavailable(err: { message?: string; code?: string } | null): boolean {
  if (!err) return false;
  const text = `${err.code ?? ''} ${err.message ?? ''}`.toLowerCase();
  return /phone_provider_disabled|sms_send_failed|unsupported phone provider|sms provider|twilio|messagebird|vonage|textlocal|phone.*(disabled|not enabled)/.test(text);
}

export function LoginForm({ next, initialError, smsEnabled = false }: { next: string; initialError: string | null; smsEnabled?: boolean }) {
  const supabase = createClient();
  const { t, fmt, err: errText } = useI18n();
  const [picked, setMethod] = useState<Method>('email');
  // "Mobile number" only once SMS is live (Admin → Settings); until then email / Google only
  const method: Method = smsEnabled ? picked : 'email';
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState<'google' | 'send' | 'verify' | null>(null);
  const [error, setError] = useState<string | null>(initialError);
  const [info, setInfo] = useState<string | null>(null);

  const callbackUrl = () => `${window.location.origin}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}`;

  async function routeAfterSignIn() {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError(t.auth.errIncomplete);
      return;
    }
    const { data } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
    const role = (data?.role ?? null) as UserRole | null;
    const target = role ? next || homeForRole(role) : `/onboarding/role${next ? `?next=${encodeURIComponent(next)}` : ''}`;
    // Full navigation so server components pick up the fresh session cookie.
    window.location.assign(target);
  }

  async function signInWithGoogle() {
    setError(null);
    setBusy('google');
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl() },
    });
    if (err) {
      setError(errText(err));
      setBusy(null);
    }
  }

  async function sendCode(e?: { preventDefault(): void }) {
    e?.preventDefault();
    setError(null);
    setInfo(null);
    if (method === 'email') {
      const value = email.trim().toLowerCase();
      if (!/^\S+@\S+\.\S+$/.test(value)) {
        setError(t.auth.errEmail);
        return;
      }
      setBusy('send');
      const { error: err } = await supabase.auth.signInWithOtp({
        email: value,
        options: { shouldCreateUser: true, emailRedirectTo: callbackUrl() },
      });
      setBusy(null);
      if (err) {
        setError(errText(err));
        return;
      }
      setSentTo(value);
      setInfo(fmt(t.auth.emailSent, { email: value }));
    } else {
      const digits = phone.replace(/\D/g, '').slice(-10);
      if (!/^[6-9]\d{9}$/.test(digits)) {
        setError(t.auth.errPhone);
        return;
      }
      setBusy('send');
      const { error: err } = await supabase.auth.signInWithOtp({ phone: `+91${digits}`, options: { shouldCreateUser: true } });
      setBusy(null);
      if (err) {
        setError(
          isSmsUnavailable(err)
            ? t.auth.errSms
            : errText(err),
        );
        return;
      }
      setSentTo(`+91${digits}`);
      setInfo(fmt(t.auth.smsSent, { phone: `${digits.slice(0, 5)} ${digits.slice(5)}` }));
    }
    setCode('');
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    if (!sentTo) return;
    const token = code.replace(/\D/g, '');
    if (token.length !== 6) {
      setError(t.auth.errCode);
      return;
    }
    setError(null);
    setBusy('verify');
    const { error: err } =
      method === 'email'
        ? await supabase.auth.verifyOtp({ email: sentTo, token, type: 'email' })
        : await supabase.auth.verifyOtp({ phone: sentTo, token, type: 'sms' });
    if (err) {
      setBusy(null);
      setError(/expired|invalid/i.test(err.message) ? t.auth.errCodeInvalid : errText(err));
      return;
    }
    await routeAfterSignIn();
  }

  return (
    <div className="mt-6 space-y-5">
      {error && <Alert tone="error">{error}</Alert>}

      <button type="button" onClick={signInWithGoogle} disabled={busy !== null} className="btn-outline w-full">
        {busy === 'google' ? <Spinner /> : <GoogleIcon />} {t.auth.google}
      </button>

      <div className="ornament text-xs text-muted">
        <span>{t.auth.orCode}</span>
      </div>

      {!sentTo ? (
        <form onSubmit={sendCode} className="space-y-4" noValidate>
          {smsEnabled && (
          <div role="tablist" aria-label={t.auth.method} className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1">
            {(['email', 'phone'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={method === m}
                onClick={() => {
                  setMethod(m);
                  setError(null);
                }}
                className={cn(
                  'inline-flex items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold transition',
                  method === m ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft',
                )}
              >
                {m === 'email' ? <Mail className="h-4 w-4" aria-hidden /> : <Smartphone className="h-4 w-4" aria-hidden />}
                {m === 'email' ? t.auth.email : t.auth.phone}
              </button>
            ))}
          </div>
          )}

          {method === 'email' ? (
            <div>
              <label htmlFor="email" className="label">
                {t.auth.emailLabel}
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                inputMode="email"
                className="input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          ) : (
            <div>
              <label htmlFor="phone" className="label">
                {t.auth.phoneLabel}
              </label>
              <div className="flex">
                <span className="inline-flex items-center rounded-l-xl border border-r-0 border-line bg-sand px-3 text-sm font-semibold text-sandalwood">
                  +91
                </span>
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel-national"
                  inputMode="numeric"
                  maxLength={10}
                  className="input rounded-l-none"
                  placeholder="98450 12345"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  required
                />
              </div>
              <p className="hint">{t.auth.smsHint}</p>
            </div>
          )}

          <button type="submit" className="btn-primary w-full" disabled={busy !== null}>
            {busy === 'send' ? <Spinner label={t.auth.sending} /> : t.auth.sendCode}
          </button>
          <LegalAgree className="text-center" />
        </form>
      ) : (
        <form onSubmit={verify} className="space-y-4" noValidate>
          {info && <Alert tone="success">{info}</Alert>}
          <div>
            <label htmlFor="otp" className="label">
              {t.auth.codeLabel}
            </label>
            <input
              id="otp"
              className="input text-center font-mono text-2xl tracking-[0.6em]"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              autoFocus
            />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={busy !== null || code.length !== 6}>
            {busy === 'verify' ? <Spinner label={t.auth.verifying} /> : t.auth.verify}
          </button>
          <div className="flex items-center justify-between text-sm">
            <button
              type="button"
              className="inline-flex items-center gap-1 font-semibold text-sandalwood-soft hover:text-saffron"
              onClick={() => {
                setSentTo(null);
                setInfo(null);
                setError(null);
              }}
            >
              <ArrowLeft className="h-4 w-4" aria-hidden /> {method === 'email' ? t.auth.changeEmail : t.auth.changeNumber}
            </button>
            <button type="button" className="font-semibold text-saffron hover:underline" onClick={sendCode} disabled={busy !== null}>
              {t.auth.resend}
            </button>
          </div>
          {method === 'email' && <p className="hint text-center">{t.auth.spamHint}</p>}
        </form>
      )}
    </div>
  );
}
