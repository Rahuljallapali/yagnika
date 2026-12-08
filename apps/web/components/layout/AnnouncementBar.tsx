'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { Megaphone, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';

const KEY = 'yagnika.announcement.dismissed';
const EVENT = 'yagnika:announcement';

function readDismissed(): string | null {
  try {
    return window.sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  return () => window.removeEventListener(EVENT, cb);
}

/** Stable short fingerprint of the text, so an edited announcement shows again after a dismiss. */
function fingerprint(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
}

/** Site-wide announcement from Admin → Settings, dismissible for the rest of the browser session. */
export function AnnouncementBar({ text, lang }: { text: string; lang: string }) {
  const { t } = useI18n();
  const id = fingerprint(text);
  // Server render + hydration: visible; after hydration the session's dismissal (if any) applies.
  const dismissed = useSyncExternalStore(subscribe, readDismissed, () => null) === id;
  const dismiss = useCallback(() => {
    try {
      window.sessionStorage.setItem(KEY, id);
    } catch {
      // storage unavailable — hidden until the next page load only
    }
    window.dispatchEvent(new Event(EVENT));
  }, [id]);

  if (dismissed) return null;
  return (
    <div role="region" aria-label={t.announcement.label} className="no-print border-b border-gold/50 bg-linear-to-r from-sand via-sand-deep/70 to-sand">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2 sm:px-6">
        <Megaphone className="h-4 w-4 shrink-0 text-saffron-dark" aria-hidden />
        <p lang={lang} className="min-w-0 flex-1 text-sm font-medium whitespace-pre-line text-sandalwood">
          {text}
        </p>
        <button type="button" onClick={dismiss} className="btn-ghost btn-sm !min-h-8 shrink-0 !px-2" aria-label={t.announcement.dismiss}>
          <X className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}
