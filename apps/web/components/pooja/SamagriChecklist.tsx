'use client';

import { useMemo, useState } from 'react';
import { Check, Copy, Printer, Share2 } from 'lucide-react';
import { samagriChecklistHtml, samagriChecklistText, type Pooja, type SamagriGroup } from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { useLocalStorage } from '@/lib/storage';

type PoojaInfo = Pick<Pooja, 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes'>;

const storageKey = (slug: string) => `yagnika:samagri:${slug}`;

/** Interactive, categorised Samagri checklist. Ticks are remembered on this device. */
export function SamagriChecklist({ pooja, groups }: { pooja: PoojaInfo; groups: SamagriGroup[] }) {
  const [stored, setStored] = useLocalStorage(storageKey(pooja.slug));
  // In-memory copy so ticking still works when storage is unavailable (e.g. blocked cookies).
  const [memory, setMemory] = useState<string | null>(null);
  const raw = stored ?? memory;
  const checked = useMemo(() => {
    try {
      return new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    } catch {
      return new Set<string>();
    }
  }, [raw]);
  const total = useMemo(() => groups.reduce((n, g) => n + g.items.length, 0), [groups]);

  function persist(next: Set<string>) {
    const value = next.size ? JSON.stringify([...next]) : null;
    setMemory(value);
    setStored(value);
  }

  function toggle(id: string) {
    const next = new Set(checked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    persist(next);
  }

  function reset() {
    persist(new Set());
  }

  if (groups.length === 0) {
    return <p className="text-sm text-muted">The Samagri list for this pooja is being prepared by our Pandits.</p>;
  }

  const done = groups.reduce((n, g) => n + g.items.filter((i) => checked.has(i.id)).length, 0);

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-48 flex-1">
          <div className="flex items-baseline justify-between text-sm">
            <span className="font-semibold text-sandalwood">
              {done} of {total} gathered
            </span>
            {done > 0 && (
              <button type="button" onClick={reset} className="text-xs font-semibold text-muted hover:text-saffron">
                Clear ticks
              </button>
            )}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
            <div className="h-full rounded-full bg-linear-to-r from-gold to-saffron transition-all" style={{ width: `${total ? (done / total) * 100 : 0}%` }} />
          </div>
        </div>
      </div>

      <div className="mt-5 space-y-6">
        {groups.map((g) => (
          <fieldset key={g.category}>
            <legend className="font-heading text-sm font-bold tracking-widest text-saffron-dark uppercase">{g.category}</legend>
            <ul className="mt-2 divide-y divide-dashed divide-line rounded-2xl border border-line bg-white/70">
              {g.items.map((i) => {
                const isOn = checked.has(i.id);
                const id = `sam-${i.id}`;
                return (
                  <li key={i.id}>
                    <label htmlFor={id} className="flex cursor-pointer items-start gap-3 px-3.5 py-3 hover:bg-sand/40">
                      <input id={id} type="checkbox" className="peer sr-only" checked={isOn} onChange={() => toggle(i.id)} />
                      <span
                        aria-hidden
                        className={cn(
                          'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-gold',
                          isOn ? 'border-saffron bg-saffron text-white' : 'border-gold/70 bg-white',
                        )}
                      >
                        {isOn && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={cn('font-medium text-ink', isOn && 'text-muted line-through')}>{i.name}</span>
                        {i.nameHindi && <span className="ml-1.5 font-deva text-sm text-sandalwood-soft">{i.nameHindi}</span>}
                        {i.optional && <span className="badge ml-2 bg-sand text-gold-deep">optional</span>}
                        {i.note && <span className="block text-xs text-muted">{i.note}</span>}
                      </span>
                      <span className="shrink-0 text-right text-sm font-semibold text-sandalwood">{i.quantity}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </fieldset>
        ))}
      </div>
    </div>
  );
}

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
