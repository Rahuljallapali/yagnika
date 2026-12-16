'use client';

import { useState } from 'react';
import { Copy, Printer, Share2 } from 'lucide-react';
import { samagriChecklistHtml, samagriChecklistText, type Pooja, type SamagriGroup } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { printHtml } from '@/lib/printHtml';

type PoojaInfo = Pick<Pooja, 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>;

/** Share (Web Share API / clipboard) and Print-to-PDF actions for a Samagri list. */
export function SamagriActions({ pooja, groups, className }: { pooja: PoojaInfo; groups: SamagriGroup[]; className?: string }) {
  const { locale, t } = useI18n();
  const [status, setStatus] = useState<string | null>(null);

  async function share() {
    const text = samagriChecklistText(pooja, groups, locale);
    const title = pooja.name;
    try {
      if (navigator.share) {
        await navigator.share({ title, text });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus(t.samagri.copied);
    } catch {
      setStatus(t.samagri.noClipboard);
    }
    window.setTimeout(() => setStatus(null), 4000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(samagriChecklistText(pooja, groups, locale));
      setStatus(t.samagri.copiedPlain);
    } catch {
      setStatus(t.samagri.noClipboard);
    }
    window.setTimeout(() => setStatus(null), 4000);
  }

  function print() {
    printHtml(samagriChecklistHtml(pooja, groups, locale));
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className="btn-outline btn-sm">
          <Share2 className="h-4 w-4" aria-hidden /> {t.samagri.share}
        </button>
        <button type="button" onClick={copy} className="btn-outline btn-sm">
          <Copy className="h-4 w-4" aria-hidden /> {t.samagri.copy}
        </button>
        <button type="button" onClick={print} className="btn-outline btn-sm">
          <Printer className="h-4 w-4" aria-hidden /> {t.samagri.print}
        </button>
      </div>
      <p className="mt-2 min-h-4 text-xs text-success" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
