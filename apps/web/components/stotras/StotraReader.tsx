'use client';

import { useEffect, useState } from 'react';
import { AArrowDown, AArrowUp, BadgeCheck, Check, Copy, Heart, Info } from 'lucide-react';
import { STOTRA_SCRIPT_LABELS, defaultStotraScript, stotraMeaning, stotraScripts, type Stotra, type StotraScript } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { Alert } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';
import { useStotraFavourites, useStotraTextSize } from './useStotraPrefs';
import { ChantPlayer } from './ChantPlayer';
import { useChant } from './useChant';

const SCRIPT_LANG: Record<StotraScript, string> = { te: 'te', sa: 'sa', en: 'en' };

/** Reader: script switch, text size, favourite, copy, listen & chant, meaning. */
export function StotraReader({ stotra }: { stotra: Stotra }) {
  const { locale, t, fmt } = useI18n();
  const s = t.stotras;
  const scripts = stotraScripts(stotra);
  const [script, setScript] = useState<StotraScript>(() => defaultStotraScript(stotra, locale));
  const { favourites, toggle } = useStotraFavourites();
  const size = useStotraTextSize();
  const [copied, setCopied] = useState(false);
  const text = stotra[`text_${script}`] ?? '';
  const meaning = stotraMeaning(stotra, locale);
  const fav = favourites.has(stotra.slug);
  const chant = useChant(text, script, stotra.category);
  const current = chant.state.line;

  // Keep the line being chanted on screen.
  useEffect(() => {
    if (current < 0) return;
    const el = document.querySelector<HTMLElement>(`[data-chant-line="${current}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 40) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [current]);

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

      <ChantPlayer chant={chant} script={script} />

      <article
        lang={SCRIPT_LANG[script]}
        className={cn('card-arch space-y-6 px-6 py-8 text-center text-sandalwood sm:px-10', script !== 'en' && 'font-deva')}
        style={{ fontSize: size.px, lineHeight: 1.85 }}
      >
        {chant.verses.map((lines, i) => (
          <p key={i}>
            {lines.map((l) => (
              <span
                key={l.index}
                data-chant-line={l.index}
                aria-current={l.index === current ? 'true' : undefined}
                className={cn('block rounded-lg px-2 transition-colors duration-300', l.index === current && 'bg-saffron/15 text-saffron-dark')}
              >
                {l.text}
              </span>
            ))}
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

      {stotra.source && (
        <p className="text-xs text-muted">
          {stotra.source_url ? (
            <a href={stotra.source_url} target="_blank" rel="noopener noreferrer" className="underline hover:text-saffron">
              {fmt(s.sourceNote, { source: stotra.source, license: stotra.source_license ?? '' })}
            </a>
          ) : (
            fmt(s.sourceNote, { source: stotra.source, license: stotra.source_license ?? '' })
          )}
        </p>
      )}
    </div>
  );
}
