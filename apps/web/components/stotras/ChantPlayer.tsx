'use client';

import { Bell, Music, Pause, Play, Square, Volume2 } from 'lucide-react';
import { CHANT_ROUNDS, type ChantSpeed, type StotraScript } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { Alert } from '@/components/ui/Feedback';
import type { Chant } from './useChant';

const SPEEDS: ChantSpeed[] = ['slow', 'normal'];

/** "Listen & chant along" controls above the text. */
export function ChantPlayer({ chant, script }: { chant: Chant; script: StotraScript }) {
  const { t, fmt } = useI18n();
  const s = t.stotras;
  const { state } = chant;
  const playing = state.status === 'playing';
  const active = state.status !== 'idle';
  const language = script === 'te' ? s.voiceTe : script === 'sa' ? s.voiceSa : s.voiceEn;

  return (
    <section className="surface space-y-4 p-4 sm:p-5" aria-labelledby="chant-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="chant-title" className="flex items-center gap-2 font-heading text-lg font-bold text-sandalwood">
          <Volume2 className="h-5 w-5 text-saffron" aria-hidden /> {s.listenTitle}
        </h2>
        {active && state.rounds > 1 && (
          <span className="badge bg-saffron/10 text-saffron-dark" aria-live="polite">
            {fmt(s.round, { n: state.round, total: state.rounds })}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chant.speechSupported && (
          <button type="button" className="btn-primary" onClick={chant.toggle} disabled={!chant.canSpeak} aria-pressed={playing}>
            {playing ? <Pause className="h-4 w-4" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />}
            {playing ? s.pause : state.status === 'paused' ? s.resume : s.listen}
          </button>
        )}
        {active && (
          <button type="button" className="btn-outline" onClick={chant.stop}>
            <Square className="h-4 w-4" aria-hidden /> {s.stop}
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={chant.toggleDroneOnly} aria-pressed={chant.droneOnly}>
          <Music className="h-4 w-4" aria-hidden /> {chant.droneOnly ? s.stopTanpura : s.tanpuraOnly}
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <fieldset>
          <legend className="label">{s.repeat}</legend>
          <div className="flex flex-wrap gap-1.5">
            {CHANT_ROUNDS.map((n) => (
              <button key={n} type="button" className="chip" aria-pressed={chant.rounds === n} onClick={() => chant.setRounds(n)}>
                ×{n}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">{s.speed}</legend>
          <div className="flex flex-wrap gap-1.5">
            {SPEEDS.map((k) => (
              <button key={k} type="button" className="chip" aria-pressed={chant.speed === k} onClick={() => chant.setSpeed(k)}>
                {s[k]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">{s.music}</legend>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="chip" aria-pressed={chant.tanpura} onClick={() => chant.setTanpura((v) => !v)}>
              <Music className="h-3.5 w-3.5" aria-hidden /> {s.tanpura}
            </button>
            <button type="button" className="chip" aria-pressed={chant.bell} onClick={() => chant.setBell((v) => !v)}>
              <Bell className="h-3.5 w-3.5" aria-hidden /> {s.bell}
            </button>
          </div>
        </fieldset>
      </div>

      {!chant.speechSupported ? (
        <Alert tone="warning">{s.noSpeech}</Alert>
      ) : !chant.hasVoice ? (
        <Alert tone="warning">{fmt(s.noVoice, { language })}</Alert>
      ) : state.error ? (
        <Alert tone="error">{s.voiceError}</Alert>
      ) : null}
      <p className="hint">{s.voiceNote}</p>
    </section>
  );
}
