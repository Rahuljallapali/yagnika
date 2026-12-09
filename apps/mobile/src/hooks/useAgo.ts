import { useEffect, useState } from 'react';

import { timeAgoL } from '@/i18n/format';
import { useI18n } from '@/providers/I18nProvider';

/** "12s ago" under a minute, else the usual "3m ago"; re-renders every 5 s. */
export function useAgo(iso: string | null): string | null {
  const { t, fmt, locale } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [iso]);
  if (!iso) return null;
  const secs = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  return secs < 60 ? fmt(t.live.secondsAgo, { n: secs }) : timeAgoL(iso, locale, new Date(now));
}
