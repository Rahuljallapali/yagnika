'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  CHANT_SPEECH_LANG,
  CHANT_SPEEDS,
  ChantSession,
  chantVerses,
  pickChantVoice,
  type ChantLine,
  type ChantSpeed,
  type ChantVoice,
  type StotraCategory,
  type StotraScript,
} from '@yagnika/shared';

// ------------------------------------------------------------------ device voices

const NO_VOICES: SpeechSynthesisVoice[] = [];
let voiceCache: SpeechSynthesisVoice[] = NO_VOICES;

function subscribeVoices(cb: () => void) {
  const ss = typeof window !== 'undefined' ? window.speechSynthesis : undefined;
  if (!ss) return () => undefined;
  ss.addEventListener('voiceschanged', cb);
  return () => ss.removeEventListener('voiceschanged', cb);
}
function voicesSnapshot() {
  const list = window.speechSynthesis?.getVoices() ?? NO_VOICES;
  if (list.length !== voiceCache.length) voiceCache = list;
  return voiceCache;
}
const noop = () => () => undefined;

// ------------------------------------------------------------------ tanpura & bell (Web Audio)

class Music {
  private ctx: AudioContext | null = null;
  private buffers = new Map<string, Promise<AudioBuffer | null>>();
  private drone: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
  private droneWanted = false;

  /** Must run inside a click: browsers only allow sound after a user gesture. */
  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
    }
    void this.ctx.resume();
    void this.load('tanpura');
    void this.load('bell');
  }

  private load(name: string) {
    const ctx = this.ctx;
    if (!ctx) return Promise.resolve(null);
    let p = this.buffers.get(name);
    if (!p) {
      p = fetch(`/audio/${name}.wav`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null);
      this.buffers.set(name, p);
    }
    return p;
  }

  async setDrone(on: boolean) {
    this.droneWanted = on;
    const ctx = this.ctx;
    if (!ctx) return;
    if (on && !this.drone) {
      const buf = await this.load('tanpura');
      if (!buf || !this.droneWanted || this.drone || ctx.state === 'closed') return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.32, ctx.currentTime + 1.5);
      src.connect(gain).connect(ctx.destination);
      src.start();
      this.drone = { src, gain };
    } else if (!on && this.drone) {
      const { src, gain } = this.drone;
      this.drone = null;
      const t = ctx.currentTime;
      gain.gain.cancelScheduledValues(t);
      gain.gain.setValueAtTime(gain.gain.value, t);
      gain.gain.linearRampToValueAtTime(0, t + 0.8);
      src.stop(t + 0.85);
    }
  }

  async ring() {
    const ctx = this.ctx;
    const buf = await this.load('bell');
    if (!ctx || !buf || ctx.state === 'closed') return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(gain).connect(ctx.destination);
    src.start();
  }

  close() {
    this.droneWanted = false;
    this.drone = null;
    void this.ctx?.close().catch(() => undefined);
    this.ctx = null;
    this.buffers.clear();
  }
}

// ------------------------------------------------------------------ controller

/** Holds the device voice settings and the music; makes a ChantSession per text. */
class Chanter {
  readonly music = new Music();
  private cfg: { voice: SpeechSynthesisVoice | null; lang: string; rate: number } = { voice: null, lang: 'hi-IN', rate: 0.7 };
  private bell = true;
  private utterance: SpeechSynthesisUtterance | null = null;

  configure(cfg: { voice: SpeechSynthesisVoice | null; lang: string; rate: number; bell: boolean }) {
    this.cfg = { voice: cfg.voice, lang: cfg.lang, rate: cfg.rate };
    this.bell = cfg.bell;
  }

  createSession(verses: ChantLine[][]) {
    const voice: ChantVoice = {
      speak: (t, h) => {
        const ss = window.speechSynthesis;
        const u = new SpeechSynthesisUtterance(t);
        u.lang = this.cfg.lang;
        if (this.cfg.voice) u.voice = this.cfg.voice;
        u.rate = this.cfg.rate;
        u.pitch = 0.95;
        u.onend = () => h.done();
        u.onerror = (e) => {
          if (e.error === 'interrupted' || e.error === 'canceled') return;
          h.error();
        };
        this.utterance = u; // keeps Chrome from dropping the callbacks
        ss.resume();
        ss.speak(u);
      },
      cancel: () => {
        if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
      },
    };
    return new ChantSession(verses, voice, {
      onBell: () => {
        if (this.bell) void this.music.ring();
      },
    });
  }

  close() {
    this.utterance = null;
    this.music.close();
  }
}

// ------------------------------------------------------------------ hook

/**
 * Reads a stotra aloud with the device voice, line by line, with an optional tanpura drone
 * and temple bell. Everything is generated on the device — no recordings.
 */
export function useChant(text: string, script: StotraScript, category: StotraCategory) {
  const verses = useMemo(() => chantVerses(text, script), [text, script]);
  const katha = category === 'KATHA';

  const speechSupported = useSyncExternalStore(
    noop,
    () => 'speechSynthesis' in window,
    () => true,
  );
  const voices = useSyncExternalStore(subscribeVoices, voicesSnapshot, () => NO_VOICES);
  const voice = useMemo(() => pickChantVoice(voices, script), [voices, script]);
  const hasVoice = voices.length === 0 || !!voice;

  const [rounds, setRoundsState] = useState(1);
  const [speed, setSpeed] = useState<ChantSpeed>(katha ? 'normal' : 'slow');
  const [tanpura, setTanpura] = useState(!katha);
  const [bell, setBell] = useState(!katha);
  const [droneOnly, setDroneOnly] = useState(false);

  const [chanter] = useState(() => new Chanter());
  const session = useMemo(() => chanter.createSession(verses), [chanter, verses]);
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);
  const playing = state.status === 'playing';

  useEffect(() => {
    chanter.configure({ voice, lang: CHANT_SPEECH_LANG[script], rate: CHANT_SPEEDS[speed], bell });
  }, [chanter, voice, script, speed, bell]);

  // Keep the session in step with the controls; stop speaking when it is replaced or the page closes.
  useEffect(() => {
    session.setRounds(rounds);
  }, [session, rounds]);
  useEffect(() => () => session.dispose(), [session]);
  useEffect(() => session.setBell(bell), [session, bell]);
  useEffect(() => session.setPauseScale(speed === 'slow' ? 1.25 : 1), [session, speed]);
  useEffect(() => () => chanter.close(), [chanter]);

  // Tanpura plays while the voice chants (if on), or on its own.
  const droneOn = droneOnly || (tanpura && playing);
  useEffect(() => {
    void chanter.music.setDrone(droneOn);
  }, [chanter, droneOn]);

  // Keep the screen awake while sound is playing.
  useEffect(() => {
    if (!droneOn && !playing) return;
    let lock: { release: () => Promise<void> } | null = null;
    let cancelled = false;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock
      ?.request('screen')
      .then((l) => {
        if (cancelled) void l.release();
        else lock = l;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      void lock?.release().catch(() => undefined);
    };
  }, [droneOn, playing]);

  function toggle() {
    if (session.getState().status === 'playing') return session.pause();
    chanter.music.unlock();
    session.play();
  }

  function toggleDroneOnly() {
    chanter.music.unlock();
    setDroneOnly((v) => !v);
  }

  return {
    verses,
    state,
    speechSupported,
    hasVoice,
    canSpeak: speechSupported && hasVoice && session.hasText,
    rounds,
    setRounds: setRoundsState,
    speed,
    setSpeed,
    tanpura,
    setTanpura,
    bell,
    setBell,
    droneOnly,
    toggleDroneOnly,
    toggle,
    stop: () => session.stop(),
  };
}

export type Chant = ReturnType<typeof useChant>;
