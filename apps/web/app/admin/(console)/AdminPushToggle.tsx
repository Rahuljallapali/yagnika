'use client';

import { useEffect, useState } from 'react';
import { BellOff, BellRing } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { browserPermission, browserPushSupport, disableBrowserPush, enableBrowserPush, storedPushToken, type PushSupport } from '@/lib/push/browser';

/** Dashboard switch: booking alerts (no Pandit / still waiting / cancelled automatically) on this browser. */
export function AdminPushToggle() {
  const [support, setSupport] = useState<PushSupport | 'loading'>('loading');
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    browserPushSupport().then((s) => {
      setSupport(s);
      setOn(browserPermission() === 'granted' && !!storedPushToken());
    });
  }, []);

  if (support === 'loading') return null;
  if (support !== 'ok') return <p className="text-xs text-muted">Booking alerts need a browser that supports notifications.</p>;

  async function toggle() {
    setBusy(true);
    setNote(null);
    try {
      const supabase = createClient();
      if (on) {
        await disableBrowserPush(supabase);
        setOn(false);
      } else {
        const p = await enableBrowserPush(supabase);
        setOn(p === 'granted');
        if (p === 'denied') setNote('Notifications are blocked for this site. Allow them in the browser’s site settings.');
      }
    } catch (e) {
      setNote(e instanceof Error ? e.message : 'Could not change notifications.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" className={on ? 'btn-ghost btn-sm' : 'btn-outline btn-sm'} onClick={toggle} disabled={busy} aria-pressed={on}>
        {on ? <BellRing className="h-4 w-4 text-saffron" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />}
        {on ? 'Booking alerts on' : 'Get booking alerts here'}
      </button>
      {note && <p className="max-w-xs text-right text-xs text-danger">{note}</p>}
    </div>
  );
}
