'use client';

import { useEffect, useState } from 'react';
import { BellOff, BellRing, Check } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { browserPermission, browserPushSupport, disableBrowserPush, enableBrowserPush, storedPushToken, type PushSupport } from '@/lib/push/browser';
import { Alert, Spinner } from '@/components/ui/Feedback';

type BrowserState = PushSupport | 'loading';

/** Profile section: this browser's push on/off, reminder emails and festival notifications. */
export function NotificationSettings({
  userId,
  initial,
  showFestivals = true,
  showEmails = false,
}: {
  userId: string;
  initial: { reminder_emails: boolean; festival_push: boolean };
  showFestivals?: boolean;
  /** Only once reminder emails are set up (BREVO_API_KEY) */
  showEmails?: boolean;
}) {
  const supabase = createClient();
  const { t, err } = useI18n();
  const U = t.notifyUi;
  const [support, setSupport] = useState<BrowserState>('loading');
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>('default');
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(initial);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    browserPushSupport().then((s) => {
      setSupport(s);
      setPermission(browserPermission());
      setOn(browserPermission() === 'granted' && !!storedPushToken());
    });
  }, []);

  async function togglePush() {
    setBusy('push');
    setError(null);
    try {
      if (on) {
        await disableBrowserPush(supabase);
        setOn(false);
      } else {
        const p = await enableBrowserPush(supabase);
        setPermission(p);
        setOn(p === 'granted');
      }
    } catch (e) {
      setError(err(e as Error));
    } finally {
      setBusy(null);
    }
  }

  async function setPref(key: 'reminder_emails' | 'festival_push', value: boolean) {
    setBusy(key);
    setError(null);
    setSaved(false);
    const { error: e } = await supabase.from('profiles').update({ [key]: value }).eq('id', userId);
    setBusy(null);
    if (e) return setError(err(e));
    setPrefs((p) => ({ ...p, [key]: value }));
    setSaved(true);
  }

  const toggle = (key: 'reminder_emails' | 'festival_push', label: string, hint: string) => (
    <label className="flex cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" className="mt-1 h-4 w-4 accent-saffron" checked={prefs[key]} disabled={busy === key} onChange={(e) => setPref(key, e.target.checked)} />
      <span>
        <span className="block font-semibold text-sandalwood">{label}</span>
        <span className="block text-sm text-muted">{hint}</span>
      </span>
    </label>
  );

  return (
    <section aria-labelledby="notify-h">
      <h2 id="notify-h" className="text-xl font-bold">
        {U.title}
      </h2>
      <div className="card mt-4 divide-y divide-line px-5 py-3">
        <div className="flex flex-wrap items-center gap-3 py-2">
          {on ? <BellRing className="h-5 w-5 text-saffron" aria-hidden /> : <BellOff className="h-5 w-5 text-muted" aria-hidden />}
          <p className="min-w-0 flex-1 text-sm text-sandalwood">
            {support === 'loading'
              ? '…'
              : support === 'ios-install'
                ? U.iosHint
                : support === 'unsupported'
                  ? U.unsupported
                  : permission === 'denied'
                    ? U.blocked
                    : on
                      ? U.enabled
                      : U.pushText}
          </p>
          {support === 'ok' && permission !== 'denied' && (
            <button type="button" className={on ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'} onClick={togglePush} disabled={busy === 'push'}>
              {busy === 'push' ? <Spinner /> : on ? <BellOff className="h-4 w-4" aria-hidden /> : <BellRing className="h-4 w-4" aria-hidden />} {on ? U.disable : U.enable}
            </button>
          )}
        </div>
        {showEmails && toggle('reminder_emails', U.emails, U.emailsHint)}
        {showFestivals && toggle('festival_push', U.festivals, U.festivalsHint)}
      </div>
      {saved && (
        <p className="mt-2 flex items-center gap-1 text-sm text-success" role="status">
          <Check className="h-4 w-4" aria-hidden /> {U.saved}
        </p>
      )}
      {error && (
        <Alert tone="error" className="mt-2">
          {error}
        </Alert>
      )}
    </section>
  );
}
