'use client';

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Diya } from '@/components/brand/Diya';
import { useI18n } from '@/lib/i18n/client';

/** Show only if the next page takes longer than this, so instant navigations don't flash. */
const DELAY_MS = 150;
/** Never leave the lamp up forever (e.g. a link that ends up not navigating). */
const MAX_MS = 15_000;

/**
 * While a clicked link loads its page, a small "lighting the lamp" badge appears at the top of
 * the screen. Detects same-site link clicks (left click, no modifier keys, same tab) and hides
 * as soon as the URL changes.
 */
export function NavigationDiya() {
  const { t } = useI18n();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const url = `${pathname}?${search}`;
  const [visible, setVisible] = useState(false);
  const [shownFor, setShownFor] = useState(url);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
  };

  // The page changed: put the lamp away (adjusting state during render, no effect needed).
  if (url !== shownFor) {
    setShownFor(url);
    if (visible) setVisible(false);
  }

  useEffect(() => {
    clear();
  }, [url]);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.hasAttribute('download') || a.getAttribute('rel')?.includes('external')) return;
      let next: URL;
      try {
        next = new URL(a.href, window.location.href);
      } catch {
        return;
      }
      if (next.origin !== window.location.origin) return;
      if (next.pathname === window.location.pathname && next.search === window.location.search) return; // same page / hash link
      clear();
      timers.current.push(
        window.setTimeout(() => setVisible(true), DELAY_MS),
        window.setTimeout(() => setVisible(false), MAX_MS),
      );
    }
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      clear();
    };
  }, []);

  if (!visible) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4" role="status" aria-live="polite">
      <div className="flex animate-rise items-center gap-2.5 rounded-full border border-gold/60 bg-parchment/95 py-1.5 pr-4 pl-2 shadow-[0_10px_30px_-12px_rgb(69_26_3/0.45)] backdrop-blur">
        <Diya size={26} igniting />
        <span className="font-heading text-xs font-semibold tracking-[0.18em] text-gold-deep uppercase">{t.errors.lamp}</span>
      </div>
    </div>
  );
}
