'use client';

import { useState } from 'react';
import { Copy, Printer, Share2 } from 'lucide-react';
import { samagriChecklistHtml, samagriChecklistText, type Pooja, type SamagriGroup } from '@yagnika/shared';

type PoojaInfo = Pick<Pooja, 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>;

/** Share (Web Share API / clipboard) and Print-to-PDF actions for a Samagri list. */
export function SamagriActions({ pooja, groups, className }: { pooja: PoojaInfo; groups: SamagriGroup[]; className?: string }) {
  const [status, setStatus] = useState<string | null>(null);

  async function share() {
    const text = samagriChecklistText(pooja, groups);
    const title = `${pooja.name} — Samagri Checklist`;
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
      setStatus('Checklist copied — paste it into WhatsApp or notes.');
    } catch {
      setStatus('Could not access the clipboard. Use Print / PDF instead.');
    }
    window.setTimeout(() => setStatus(null), 4000);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(samagriChecklistText(pooja, groups));
      setStatus('Checklist copied to clipboard.');
    } catch {
      setStatus('Could not access the clipboard.');
    }
    window.setTimeout(() => setStatus(null), 4000);
  }

  function print() {
    const html = samagriChecklistHtml(pooja, groups);
    const w = window.open('', '_blank', 'width=820,height=900');
    if (w) {
      w.document.open();
      w.document.write(html);
      w.document.close();
      w.focus();
      // give fonts/SVG a moment to lay out before opening the print (Save as PDF) dialog
      window.setTimeout(() => w.print(), 350);
      return;
    }
    // Pop-up blocked: print through a hidden iframe instead.
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
    frame.srcdoc = html;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
      window.setTimeout(() => frame.remove(), 1000);
    };
    document.body.appendChild(frame);
  }

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={share} className="btn-outline btn-sm">
          <Share2 className="h-4 w-4" aria-hidden /> Share list
        </button>
        <button type="button" onClick={copy} className="btn-outline btn-sm">
          <Copy className="h-4 w-4" aria-hidden /> Copy text
        </button>
        <button type="button" onClick={print} className="btn-outline btn-sm">
          <Printer className="h-4 w-4" aria-hidden /> Download / Print PDF
        </button>
      </div>
      <p className="mt-2 min-h-4 text-xs text-success" aria-live="polite">
        {status}
      </p>
    </div>
  );
}
