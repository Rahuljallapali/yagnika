'use client';

import { useEffect, useState } from 'react';
import { BellOff, BellRing, Check } from 'lucide-react';
import {
  DAY_MARKER_NAMES,
  DEVOTIONAL_ALERTS,
  DEVOTIONAL_DAY_NAMES,
  hourLabel,
  JAPA_HOURS,
  PANCHANG_NAMES,
  REMINDER_HOURS,
  type DayMarker,
  type DevotionalAlert,
  type NotifyPrefs,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { browserPermission, browserPushSupport, disableBrowserPush, enableBrowserPush, storedPushToken, type PushSupport } from '@/lib/push/browser';
import { Alert, Spinner } from '@/components/ui/Feedback';

type BrowserState = PushSupport | 'loading';

/** Profile section: this browser's push on/off, reminder time, emails, festivals, vratams / tithis and personal reminders. */
export function NotificationSettings({
  userId,
  initial,
  showFestivals = true,
  showEmails = false,
}: {
  userId: string;
  initial: NotifyPrefs;
  showFestivals?: boolean;
  /** Only once reminder emails are set up (BREVO_API_KEY) */
  showEmails?: boolean;
}) {
  const supabase = createClient();
  const { locale, t, err } = useI18n();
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

  async function setPref<K extends keyof NotifyPrefs>(key: K, value: NotifyPrefs[K]) {
    setBusy(key);
    setError(null);
    setSaved(false);
    const { error: e } = await supabase.from('profiles').update({ [key]: value }).eq('id', userId);
    setBusy(null);
    if (e) return setError(err(e));
    setPrefs((p) => ({ ...p, [key]: value }));
    setSaved(true);
  }

  const alertLabel = (a: DevotionalAlert) =>
    a === 'MAHALAYA' ? U.mahalaya : a === 'SPECIAL' ? U.special : a === 'SHIVARATRI' ? DEVOTIONAL_DAY_NAMES.SHIVARATRI[locale] : DAY_MARKER_NAMES[a as DayMarker][locale];
  const setAlert = (a: DevotionalAlert, on: boolean) =>
    setPref('devotional_alerts', DEVOTIONAL_ALERTS.filter((x) => (x === a ? on : prefs.devotional_alerts.includes(x))));

  const toggle = (key: 'reminder_emails' | 'festival_push' | 'morning_panchangam', label: string, hint: string) => (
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
        {showFestivals && (
          <fieldset className="py-2">
            <legend className="font-semibold text-sandalwood">{U.devotionalTitle}</legend>
            <p className="text-sm text-muted">{U.devotionalHint}</p>
            <div className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-2">
              {DEVOTIONAL_ALERTS.map((a) => (
                <label key={a} className="flex cursor-pointer items-start gap-2 py-1 text-sm text-sandalwood">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 accent-saffron"
                    checked={prefs.devotional_alerts.includes(a)}
                    disabled={busy === 'devotional_alerts'}
                    onChange={(e) => setAlert(a, e.target.checked)}
                  />
                  <span>{alertLabel(a)}</span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="py-2">
          <p className="font-semibold text-sandalwood">{U.personalTitle}</p>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="nf-hour" className="label">
                {U.reminderHour}
              </label>
              <select id="nf-hour" className="input" value={prefs.reminder_hour} disabled={busy === 'reminder_hour'} onChange={(e) => setPref('reminder_hour', Number(e.target.value))}>
                {REMINDER_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted">{U.reminderHourHint}</p>
            </div>
            <div>
              <label htmlFor="nf-janma" className="label">
                {U.janma}
              </label>
              <select
                id="nf-janma"
                className="input"
                value={prefs.janma_nakshatra ?? ''}
                disabled={busy === 'janma_nakshatra'}
                onChange={(e) => setPref('janma_nakshatra', e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">{U.janmaNone}</option>
                {PANCHANG_NAMES[locale].nakshatra.map((n, i) => (
                  <option key={n} value={i + 1}>
                    {n}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-muted">{U.janmaHint}</p>
            </div>
            <div>
              <label htmlFor="nf-japa" className="label">
                {U.japa}
              </label>
              <select
                id="nf-japa"
                className="input"
                value={prefs.japa_reminder_hour ?? ''}
                disabled={busy === 'japa_reminder_hour'}
                onChange={(e) => setPref('japa_reminder_hour', e.target.value ? Number(e.target.value) : null)}
              >
                <option value="">{U.japaOff}</option>
                {JAPA_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {hourLabel(h)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        {toggle('morning_panchangam', U.morning, U.morningHint)}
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
