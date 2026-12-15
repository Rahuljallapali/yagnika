'use client';

import { useState } from 'react';
import { AArrowDown, AArrowUp, BadgeCheck, Check, Copy, Heart, Info } from 'lucide-react';
import { STOTRA_SCRIPT_LABELS, defaultStotraScript, stotraMeaning, stotraScripts, type Stotra, type StotraScript } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { Alert } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { useStotraFavourites, useStotraTextSize } from './useStotraPrefs';

const SCRIPT_LANG: Record<StotraScript, string> = { te: 'te', sa: 'sa', en: 'en' };

/** Reader: script switch, text size, favourite, copy, meaning. */
export function StotraReader({ stotra }: { stotra: Stotra }) {
  const { locale, t } = useI18n();
  const s = t.stotras;
  const scripts = stotraScripts(stotra);
  const [script, setScript] = useState<StotraScript>(() => defaultStotraScript(stotra, locale));
  const { favourites, toggle } = useStotraFavourites();
  const size = useStotraTextSize();
  const [copied, setCopied] = useState(false);
  const text = stotra[`text_${script}`] ?? '';
  const meaning = stotraMeaning(stotra, locale);
  const fav = favourites.has(stotra.slug);
  const verses = text.split(/\n\s*\n/).map((v) => v.trim()).filter(Boolean);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // clipboard blocked — nothing to do
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {scripts.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label={s.script}>
            {scripts.map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={script === k} onClick={() => setScript(k)} lang={SCRIPT_LANG[k] === 'sa' ? 'hi' : SCRIPT_LANG[k]}>
                {STOTRA_SCRIPT_LABELS[k]}
              </button>
            ))}
          </div>
        ) : (
          <span />
        )}
        <div className="flex items-center gap-1">
          <span className="sr-only">{s.textSize}</span>
          <button type="button" className="btn-ghost btn-sm" onClick={() => size.change(-1)} disabled={size.index === 0} aria-label={s.smaller} title={s.smaller}>
            <AArrowDown className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => size.change(1)} aria-label={s.larger} title={s.larger}>
            <AArrowUp className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={copy} aria-label={s.copy} title={s.copy}>
            {copied ? <Check className="h-4 w-4 text-success" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
            <span className="sr-only" aria-live="polite">
              {copied ? s.copied : ''}
            </span>
          </button>
          <button type="button" className="btn-ghost btn-sm" onClick={() => toggle(stotra.slug)} aria-pressed={fav} aria-label={fav ? s.unfavourite : s.favourite} title={fav ? s.unfavourite : s.favourite}>
            <Heart className={cn('h-4 w-4', fav && 'fill-vermilion text-vermilion')} aria-hidden />
          </button>
        </div>
      </div>

      {stotra.reviewed ? (
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-success">
          <BadgeCheck className="h-4 w-4" aria-hidden /> {s.verified}
        </p>
      ) : (
        <Alert tone="warning" title={s.pendingReview}>
          {s.pendingReviewNote}
        </Alert>
      )}

      <article
        lang={SCRIPT_LANG[script]}
        className={cn('card-arch space-y-6 px-6 py-8 text-center text-sandalwood sm:px-10', script !== 'en' && 'font-deva')}
        style={{ fontSize: size.px, lineHeight: 1.85 }}
      >
        {verses.map((v, i) => (
          <p key={i} className="whitespace-pre-line">
            {v}
          </p>
        ))}
      </article>

      {meaning && (
        <section className="surface p-5">
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-sandalwood">
            <Info className="h-4 w-4 text-gold-deep" aria-hidden /> {s.meaning}
          </h2>
          <p className="mt-2 leading-relaxed whitespace-pre-line text-ink">{meaning}</p>
        </section>
      )}
    </div>
  );
}
