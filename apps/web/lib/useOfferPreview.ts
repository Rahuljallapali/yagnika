'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { OfferPreview } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';

type Run = (code: string | null) => PromiseLike<{ data: unknown; error: { message: string } | null }>;

/**
 * Offer state for a checkout. With no code typed the server picks the best automatic offer;
 * `apply(code)` checks a typed code. The preview is re-fetched (debounced) whenever `key` — the
 * cart / Samagri option — changes. If a code stops applying after a cart change it is dropped with
 * a localised explanation and the automatic offer (if any) takes over. The server re-applies the
 * same rules when the order is placed, so this is only ever a preview.
 */
export function useOfferPreview(run: Run, key: string, enabled: boolean) {
  const { t, fmt, err: errText } = useI18n();
  const [code, setCode] = useState<string | null>(null);
  const [result, setResult] = useState<{ key: string; code: string | null; preview: OfferPreview } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const { data, error: e } = await runRef.current(code);
      if (cancelled) return;
      if (e) {
        if (code) {
          // The typed code no longer applies (cart changed, limit reached…): fall back to automatic offers.
          setError(fmt(t.offers.codeDropped, { code, reason: errText(e) }));
          setCode(null);
        }
        return;
      }
      setResult({ key, code, preview: data as OfferPreview });
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [key, code, enabled, fmt, errText, t.offers.codeDropped]);

  const apply = useCallback(
    async (raw: string) => {
      const typed = raw.trim().toUpperCase();
      if (!typed) return false;
      setBusy(true);
      setError(null);
      const { data, error: e } = await runRef.current(typed);
      setBusy(false);
      if (e) {
        setError(errText(e));
        return false;
      }
      setCode(typed);
      setResult({ key, code: typed, preview: data as OfferPreview });
      return true;
    },
    [key, errText],
  );

  const remove = useCallback(() => {
    setCode(null);
    setError(null);
  }, []);

  // A result for the applied code (it may be for the previous cart while the new one is fetched).
  const preview = enabled && result && result.code === code && result.preview.offer_id ? result.preview : null;
  return {
    /** The code the devotee applied (null = automatic offers only) — pass it to the create RPC */
    code,
    preview,
    discount: preview?.discount ?? 0,
    /** True while the shown discount is for an older cart */
    stale: !!result && result.key !== key,
    error,
    busy,
    apply,
    remove,
  };
}
