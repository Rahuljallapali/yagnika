'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { Bell, BellOff, RotateCcw, Undo2, Vibrate, VibrateOff } from 'lucide-react';
import {
  JAPA_BEADS,
  JAPA_MANTRAS,
  japaMantra,
  japaMantraText,
  japaReset,
  japaSetBeads,
  japaSetMantra,
  japaStreak,
  japaToday,
  japaUndo,
  malaLayout,
  todayIST,
  type JapaState,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { countBead, japaServerSnapshot, japaSnapshot, setJapa, subscribeJapa } from './japaStore';

const SIZE = 320;

/** Space / Enter anywhere on the page counts, unless the visitor is typing or on another control. */
function onKey(e: KeyboardEvent) {
  if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return;
  const el = e.target as HTMLElement | null;
  if (el && el !== document.body && el.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
  e.preventDefault();
  countBead();
}

function Mala({ s }: { s: JapaState }) {
  const m = malaLayout(s.beads, SIZE);
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="absolute inset-0 h-full w-full" aria-hidden>
      <circle cx={m.center} cy={m.center} r={m.radius} fill="none" stroke="#C9A227" strokeOpacity={0.45} strokeWidth={1.2} />
      {m.beads.map((b, i) => {
        const done = i < s.count;
        const next = i === s.count;
        return (
          <circle
            key={i}
            cx={b.x}
            cy={b.y}
            r={next ? m.bead * 1.25 : m.bead}
            fill={done ? '#8B3A1A' : '#F3E3C3'}
            stroke={next ? '#E8590C' : done ? '#5C2410' : '#C9A227'}
            strokeWidth={next ? 2 : 0.8}
          />
        );
      })}
      <circle cx={m.meru.x} cy={m.meru.y} r={m.meru.r} fill="#C9A227" stroke="#8A6D12" strokeWidth={1.2} />
      <path d={`M ${m.meru.x} ${m.meru.y + m.meru.r} l -4 12 m 4 -12 l 0 13 m 0 -13 l 4 12`} stroke="#B4441C" strokeWidth={1.6} strokeLinecap="round" />
    </svg>
  );
}

export function JapaCounter() {
  const { locale, t, fmt } = useI18n();
  const j = t.japa;
  const s = useSyncExternalStore(subscribeJapa, japaSnapshot, japaServerSnapshot);
  const today = todayIST();
  const mantra = japaMantra(s.mantra);
  const script = japaMantraText(mantra, locale);
  const showRoman = locale === 'en' && mantra.en;
  const justFinished = s.count === 0 && s.malas > 0;

  useEffect(() => {
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const update = (next: JapaState) => setJapa(next);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
      <div className="flex flex-col items-center">
        <button
          type="button"
          onClick={countBead}
          aria-label={`${j.tap} — ${fmt(j.countLabel, { count: s.count, beads: s.beads })}`}
          className="relative aspect-square w-full max-w-[26rem] touch-manipulation rounded-full bg-radial from-amber-50 via-orange-50 to-transparent outline-none select-none focus-visible:ring-4 focus-visible:ring-saffron/40 active:scale-[0.99]"
        >
          <Mala s={s} />
          <span className="absolute inset-[18%] flex flex-col items-center justify-center rounded-full border border-gold/40 bg-white/85 px-4 text-center shadow-inner">
            <span className="text-6xl font-bold text-sandalwood tabular-nums sm:text-7xl">{s.count}</span>
            <span className="text-sm font-semibold text-muted">/ {s.beads}</span>
            {script ? (
              <span lang={locale === 'te' ? 'te' : 'sa'} className={cn('mt-2 line-clamp-3 font-semibold text-vermilion', script.length > 40 ? 'text-xs' : 'text-base')}>
                {showRoman ? mantra.en : script}
              </span>
            ) : (
              <span className="mt-2 text-sm text-sandalwood-soft">{j.tap}</span>
            )}
          </span>
        </button>
        <p className="mt-3 text-center text-sm text-sandalwood-soft">{j.tapHint}</p>
        <p aria-live="polite" className={cn('mt-1 h-6 text-center font-semibold text-vermilion transition-opacity', justFinished ? 'opacity-100' : 'opacity-0')}>
          {justFinished ? `🪔 ${fmt(j.roundDone, { n: s.malas })}` : ''}
        </p>
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={() => update(japaUndo(s, today))} disabled={s.count === 0 && s.malas === 0}>
            <Undo2 className="h-4 w-4" aria-hidden /> {j.undo}
          </button>
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() => {
              if (window.confirm(j.resetConfirm)) update(japaReset(s));
            }}
            disabled={s.count === 0 && s.malas === 0}
          >
            <RotateCcw className="h-4 w-4" aria-hidden /> {j.reset}
          </button>
        </div>
      </div>

      <div className="space-y-5">
        <dl className="grid grid-cols-3 gap-2 text-center">
          {[
            [j.malasLabel, s.malas],
            [j.today, japaToday(s, today)],
            [j.daysInRow, japaStreak(s.log, today)],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-line bg-white/80 px-2 py-3">
              <dd className="text-2xl font-bold text-sandalwood tabular-nums">{value}</dd>
              <dt className="text-xs leading-tight text-muted">{label}</dt>
            </div>
          ))}
        </dl>

        <fieldset>
          <legend className="label">{j.mantra}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {JAPA_MANTRAS.map((m) => (
              <button key={m.id} type="button" className="chip" aria-pressed={m.id === s.mantra} onClick={() => update(japaSetMantra(s, m.id))}>
                {m.name[locale]}
              </button>
            ))}
          </div>
          {script ? (
            <p lang={locale === 'te' ? 'te' : 'sa'} className="mt-3 rounded-xl bg-orange-50 px-3 py-2 text-center font-semibold text-vermilion">
              {script}
              {locale !== 'te' && mantra.en && <span className="mt-1 block text-sm font-normal text-sandalwood-soft" lang="en">{mantra.en}</span>}
            </p>
          ) : (
            <p className="hint mt-3">{j.anyHint}</p>
          )}
        </fieldset>

        <fieldset>
          <legend className="label">{j.beads}</legend>
          <div className="mt-2 flex gap-2">
            {JAPA_BEADS.map((b) => (
              <button key={b} type="button" className="chip" aria-pressed={b === s.beads} onClick={() => update(japaSetBeads(s, b))}>
                {b}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap gap-2">
          <button type="button" className="chip" aria-pressed={s.sound} onClick={() => update({ ...s, sound: !s.sound })}>
            {s.sound ? <Bell className="h-4 w-4" aria-hidden /> : <BellOff className="h-4 w-4" aria-hidden />} {j.sound}
          </button>
          <button type="button" className="chip" aria-pressed={s.vibrate} onClick={() => update({ ...s, vibrate: !s.vibrate })}>
            {s.vibrate ? <Vibrate className="h-4 w-4" aria-hidden /> : <VibrateOff className="h-4 w-4" aria-hidden />} {j.vibrate}
          </button>
        </div>
        <p className="hint">{j.saved}</p>
      </div>
    </div>
  );
}
