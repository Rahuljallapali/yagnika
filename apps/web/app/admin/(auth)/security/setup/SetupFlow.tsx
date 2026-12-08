'use client';

import { useState } from 'react';
import { ArrowRight, CheckCircle2, KeyRound, ShieldCheck, Smartphone, TabletSmartphone } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert } from '@/components/ui/Feedback';
import { TotpEnroll } from '@/components/admin-auth/TotpEnroll';
import { PasswordForm } from '@/components/admin-auth/PasswordForm';
import { RECOVERY_SQL } from '@/components/admin-auth/rules';

type Phase = 'intro' | 'enroll' | 'password' | 'backup' | 'backupEnroll' | 'done';

export function SetupFlow({ email, hasPassword, hasFactor, next }: { email: string; hasPassword: boolean; hasFactor: boolean; next: string }) {
  const [phase, setPhase] = useState<Phase>(hasFactor ? (hasPassword ? 'backup' : 'password') : 'intro');
  const [pwSet, setPwSet] = useState(hasPassword);
  const [devices, setDevices] = useState<string[]>([]);

  const afterAuthenticator = (name: string) => {
    setDevices((d) => [...d, name]);
    setPhase(pwSet ? 'backup' : 'password');
  };
  const open = () => window.location.assign(next);

  const steps = [
    { key: 'auth', label: 'Authenticator app', done: hasFactor || devices.length > 0 },
    { key: 'pw', label: 'Password', done: pwSet },
    { key: 'backup', label: 'Backup device', done: devices.length > 1 || phase === 'done' },
  ];
  const current = phase === 'intro' || phase === 'enroll' ? 'auth' : phase === 'password' ? 'pw' : 'backup';

  return (
    <div className="space-y-6">
      <header>
        <p className="eyebrow">Staff sign-in</p>
        <h1 className="mt-1 text-3xl font-bold">Protect your admin account</h1>
        <p className="mt-2 text-sandalwood-soft">
          Admin access can see devotees’ phone numbers and addresses and move money, so it needs two things to sign in: your <strong>password</strong> and a{' '}
          <strong>6-digit code from an authenticator app</strong> on your phone. It takes about two minutes.
        </p>
      </header>

      <ol className="grid grid-cols-3 gap-2 text-xs sm:text-sm" aria-label="Setup steps">
        {steps.map((s, i) => (
          <li
            key={s.key}
            aria-current={current === s.key ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-3 py-2 font-semibold',
              current === s.key ? 'border-saffron bg-white text-sandalwood' : s.done ? 'border-success/30 bg-green-50 text-success' : 'border-line text-muted',
            )}
          >
            {s.done ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> : <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sand text-[11px]">{i + 1}</span>}
            {s.label}
          </li>
        ))}
      </ol>

      <section className="card-arch px-5 pt-8 pb-6 sm:px-8">
        {phase === 'intro' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Smartphone className="h-5 w-5 text-saffron" aria-hidden /> Step 1 · Add an authenticator app
            </h2>
            <p className="text-sm text-sandalwood-soft">
              An authenticator app shows a new 6-digit code every 30 seconds. It works offline and is free — no SMS charges. If someone learns your password, they still can’t
              get in without your phone.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm text-sandalwood-soft marker:text-saffron">
              <li>
                <strong>Google Authenticator</strong> — Play Store / App Store
              </li>
              <li>
                <strong>Microsoft Authenticator</strong> — Play Store / App Store
              </li>
            </ul>
            <button type="button" className="btn-primary" onClick={() => setPhase('enroll')}>
              I have the app — continue <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}

        {phase === 'enroll' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <Smartphone className="h-5 w-5 text-saffron" aria-hidden /> Step 1 · Add an authenticator app
            </h2>
            <TotpEnroll defaultName="My phone" submitLabel="Verify" onVerified={afterAuthenticator} onCancel={() => setPhase('intro')} />
          </div>
        )}

        {phase === 'password' && (
          <div className="space-y-4">
            {devices.length > 0 && <Alert tone="success">Authenticator added — this session is now verified.</Alert>}
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <KeyRound className="h-5 w-5 text-saffron" aria-hidden /> Step 2 · Choose a password
            </h2>
            <p className="text-sm text-sandalwood-soft">
              From now on you’ll sign in at <strong>/admin/login</strong> with <strong>{email}</strong>, this password and the code from your app. Use a password you don’t use
              anywhere else — a password manager helps.
            </p>
            <PasswordForm
              email={email}
              submitLabel="Save password"
              onDone={() => {
                setPwSet(true);
                setPhase('backup');
              }}
            />
          </div>
        )}

        {phase === 'backup' && (
          <div className="space-y-4">
            {pwSet && devices.length > 0 && <Alert tone="success">You’re all set: password and authenticator app are on.</Alert>}
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <TabletSmartphone className="h-5 w-5 text-saffron" aria-hidden /> Step 3 · Add a backup device (strongly recommended)
            </h2>
            <p className="text-sm text-sandalwood-soft">
              There are no printable recovery codes. If your phone is lost, broken or reset, a <strong>second device</strong> — a spare phone, a tablet, or a trusted
              colleague’s phone kept safe — is the only way back in without help from the project owner.
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-primary" onClick={() => setPhase('backupEnroll')}>
                <TabletSmartphone className="h-4 w-4" aria-hidden /> Add a backup device
              </button>
              <button type="button" className="btn-outline" onClick={open}>
                Not now — open the admin console
              </button>
            </div>
          </div>
        )}

        {phase === 'backupEnroll' && (
          <div className="space-y-4">
            <h2 className="flex items-center gap-2 text-xl font-bold">
              <TabletSmartphone className="h-5 w-5 text-saffron" aria-hidden /> Add a backup device
            </h2>
            <p className="text-sm text-sandalwood-soft">Do this on the second device. Each device gets its own QR code.</p>
            <TotpEnroll
              defaultName="Backup device"
              submitLabel="Add device"
              onVerified={(name) => {
                setDevices((d) => [...d, name]);
                setPhase('done');
              }}
              onCancel={() => setPhase('backup')}
            />
          </div>
        )}

        {phase === 'done' && (
          <div className="space-y-4 text-center">
            <ShieldCheck className="mx-auto h-12 w-12 text-success" aria-hidden />
            <h2 className="text-xl font-bold">Your admin account is protected</h2>
            <p className="text-sm text-sandalwood-soft">You can manage devices and your password any time under Admin → Security.</p>
            <button type="button" className="btn-primary" onClick={open}>
              Open the admin console <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        )}
      </section>

      <details className="rounded-2xl border border-line bg-sand/40 px-5 py-4 text-sm text-sandalwood-soft">
        <summary className="cursor-pointer font-semibold text-sandalwood">Lost your phone?</summary>
        <p className="mt-2">
          Use your backup device. If you have none, the <strong>Supabase project owner</strong> can remove your authenticators from the Supabase dashboard (SQL Editor) by
          running:
        </p>
        <pre className="mt-2 overflow-x-auto rounded-lg bg-white p-3 font-mono text-xs text-sandalwood">{RECOVERY_SQL(email)}</pre>
        <p className="mt-2">Then sign in again with your password (or email code) and set up a new authenticator here.</p>
      </details>
    </div>
  );
}
