'use client';

import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { browserPermission, browserPushSupport, enableBrowserPush, refreshBrowserPush } from '@/lib/push/browser';
import { Spinner } from '@/components/ui/Feedback';

const DISMISS_KEY = 'yagnika-push-dismissed';
const DISMISS_DAYS = 30;

/**
 * "Turn on notifications" card for signed-in pages. Hidden when the browser can't do push, when
 * the person already chose, or for 30 days after "Not now". With permission already given it
 * silently keeps this browser registered to the signed-in account.
 */
export function PushPrompt({ priest = false }: { priest?: boolean }) {
  const { t } = useI18n();
  const U = t.notifyUi;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    browserPushSupport().then((support) => {
      if (cancelled || support !== 'ok') return;
      const permission = browserPermission();
      if (permission === 'granted') {
        refreshBrowserPush(createClient()).catch(() => undefined);
        return;
      }
      const dismissed = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      setShow(permission === 'default' && Date.now() - dismissed > DISMISS_DAYS * 86_400_000);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  async function enable() {
    setBusy(true);
    try {
      await enableBrowserPush(createClient());
    } catch {
      // The settings section explains a blocked permission.
    } finally {
      setBusy(false);
      setShow(false);
    }
  }

  return (
    <section aria-labelledby="push-prompt-h" className="card relative flex flex-wrap items-center gap-3 border-saffron/50 px-5 py-4">
      <BellRing className="h-6 w-6 shrink-0 text-saffron" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 id="push-prompt-h" className="text-base font-bold">
          {U.pushTitle}
        </h2>
        <p className="text-sm text-sandalwood-soft">{priest ? U.pushTextPriest : U.pushText}</p>
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn-primary btn-sm" onClick={enable} disabled={busy}>
          {busy ? <Spinner /> : <BellRing className="h-4 w-4" aria-hidden />} {U.enable}
        </button>
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={() => {
            localStorage.setItem(DISMISS_KEY, String(Date.now()));
            setShow(false);
          }}
        >
          <X className="h-4 w-4" aria-hidden /> {U.later}
        </button>
      </div>
    </section>
  );
}
