'use client';

import { useRef, useState } from 'react';
import { Download, MessageCircle, Share2, X } from 'lucide-react';
import type { ShareCard } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';
import { drawShareCard } from './drawShareCard';

/**
 * "Share" — draws the card as a picture and opens the phone's share sheet (WhatsApp, …). Where
 * the browser can't share files, a dialog offers the picture to download and the link for WhatsApp.
 */
export function ShareCardButton({
  card,
  fileName,
  path,
  className,
  tone = 'outline',
}: {
  card: ShareCard | (() => ShareCard);
  fileName: string;
  /** Page to link to, e.g. /panchangam?date=2026-12-16 */
  path: string;
  className?: string;
  tone?: 'outline' | 'onDark';
}) {
  const { t } = useI18n();
  const s = t.share;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [preview, setPreview] = useState<{ url: string; text: string } | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  function close() {
    dialog.current?.close();
    if (preview) URL.revokeObjectURL(preview.url);
    setPreview(null);
  }

  async function share() {
    setBusy(true);
    setError(false);
    try {
      const c = typeof card === 'function' ? card() : card;
      const blob = await drawShareCard(c);
      const text = `${c.title}\n${window.location.origin}${path}`;
      const file = new File([blob], fileName, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], text });
          return;
        } catch (e) {
          if ((e as DOMException).name === 'AbortError') return; // the visitor closed the share sheet
        }
      }
      setPreview({ url: URL.createObjectURL(blob), text });
      requestAnimationFrame(() => dialog.current?.showModal());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={share}
        disabled={busy}
        title={error ? s.failed : undefined}
        className={cn(
          tone === 'onDark'
            ? 'inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20'
            : 'btn-outline btn-sm',
          className,
        )}
      >
        {busy ? <Spinner className="h-3.5 w-3.5" /> : <Share2 className="h-4 w-4" aria-hidden />}
        {busy ? s.preparing : error ? s.failed : s.share}
      </button>

      <dialog
        ref={dialog}
        onClose={close}
        className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-gold/60 bg-parchment p-0 shadow-xl backdrop:bg-black/50"
      >
        {preview && (
          <div className="p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-heading text-lg font-bold">{s.share}</h2>
              <button type="button" onClick={close} className="rounded-full p-1.5 hover:bg-sand" aria-label={s.close}>
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob: URL */}
            <img src={preview.url} alt="" className="mt-3 max-h-[60vh] w-full rounded-xl border border-line object-contain" />
            <p className="hint mt-3">{s.fallbackHint}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={preview.url} download={fileName} className="btn-primary btn-sm">
                <Download className="h-4 w-4" aria-hidden /> {s.download}
              </a>
              <a href={`https://wa.me/?text=${encodeURIComponent(preview.text)}`} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                <MessageCircle className="h-4 w-4" aria-hidden /> {s.whatsapp}
              </a>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
