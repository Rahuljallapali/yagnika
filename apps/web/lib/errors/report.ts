'use client';

import { createClient } from '@/lib/supabase/client';

/** Noise from browsers and extensions, not from Yagnika's code. */
const IGNORED = [/ResizeObserver loop/i, /chrome-extension:|moz-extension:|safari-extension:/i, /^Script error\.?$/i, /NEXT_REDIRECT|NEXT_NOT_FOUND/, /Load failed|Failed to fetch|NetworkError/i];
const sent = new Set<string>();

/** Sends an unexpected browser error to the error log (Admin → Errors). Never throws. */
export function reportClientError(error: unknown, context?: string) {
  try {
    const e = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error));
    const digest = (e as Error & { digest?: string }).digest;
    const message = `${context ? `${context}: ` : ''}${e.message || e.name}${digest ? ` (digest ${digest})` : ''}`.slice(0, 500);
    const stack = e.stack ?? '';
    if (IGNORED.some((re) => re.test(message) || re.test(stack.split('\n')[1] ?? ''))) return;
    // Once per page load per error, and at most 10 per page load.
    if (sent.has(message) || sent.size >= 10) return;
    sent.add(message);
    void createClient()
      .rpc('log_app_error', {
        p_source: 'web',
        p_message: message,
        p_stack: stack.slice(0, 4000) || null,
        p_url: window.location.pathname + window.location.search,
        p_release: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null,
        p_user_agent: navigator.userAgent.slice(0, 300),
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // reporting must never break the page
  }
}
