import type { StotraScript } from './stotras';

// This package has no DOM/Node typings; both platforms provide these timers.
declare function setTimeout(cb: () => void, ms: number): unknown;
declare function clearTimeout(id: unknown): void;

/** Repeat counts offered for chanting (japa counts). */
export const CHANT_ROUNDS = [1, 3, 11, 21, 108] as const;

/** Speech rates (1 = the voice's normal speed). Chanting is slower than talking. */
export const CHANT_SPEEDS = { slow: 0.7, normal: 0.9 } as const;
export type ChantSpeed = keyof typeof CHANT_SPEEDS;

/** BCP-47 language to ask the device voice for, per script. Devanagari is read by a Hindi voice. */
export const CHANT_SPEECH_LANG: Record<StotraScript, string> = { te: 'te-IN', sa: 'hi-IN', en: 'en-IN' };

/** Voice language prefixes that can read each script, best first. */
const VOICE_PREFIXES: Record<StotraScript, string[]> = {
  te: ['te'],
  sa: ['sa', 'hi', 'mr', 'ne'],
  en: ['en-in', 'en'],
};

/** Pick the best installed voice for a script, or null when the device has none. */
export function pickChantVoice<V extends { lang: string; name?: string }>(voices: readonly V[], script: StotraScript): V | null {
  const norm = (l: string) => l.toLowerCase().replace(/_/g, '-');
  for (const prefix of VOICE_PREFIXES[script]) {
    const matches = voices.filter((v) => norm(v.lang).startsWith(prefix));
    if (matches.length) {
      // Natural / Google voices sound far better than the old system voices.
      return matches.find((v) => /natural|google|neural|enhanced/i.test(v.name ?? '')) ?? matches[0];
    }
  }
  return null;
}

export interface ChantLine {
  /** Position in the whole text — used to highlight the line being spoken. */
  index: number;
  verse: number;
  text: string;
  /** What the voice reads: verse numbers and danda marks removed. Empty = skipped. */
  speak: string;
}

/** Clean a displayed line into something a voice can read. */
export function speakableLine(line: string, script: StotraScript): string {
  let s = line
    .replace(/\(\s*[\d०-९౦-౯]+\s*\)/g, ' ')
    .replace(/[॥।|]+/g, ' ')
    .replace(/[\d०-९౦-౯]+/g, ' ')
    .replace(/[—–]/g, ', ')
    // Vedic marks: the anusvara ꣳ is read as ं, the svara accents are dropped.
    .replace(/ꣳ/g, 'ं')
    .replace(/[\u0951-\u0954\u1CD0-\u1CFF]/g, '');
  // Roman transliteration: drop the diacritics (ā → a, ṃ → m) so the voice doesn't spell them out.
  if (script === 'en') s = s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return s.replace(/\s+/g, ' ').trim();
}

/** Split a text into verses (blank-line separated) and lines. */
export function chantVerses(text: string, script: StotraScript): ChantLine[][] {
  let index = 0;
  return text
    .split(/\n\s*\n/)
    .map((v) => v.trim())
    .filter(Boolean)
    .map((verse, vi) =>
      verse
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => ({ index: index++, verse: vi, text: l, speak: speakableLine(l, script) })),
    );
}

/** Browsers cut off very long utterances, so long lines (kathas) are read in sentence-sized pieces. */
export function speechChunks(text: string, max = 180): string[] {
  if (text.length <= max) return [text];
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const window = rest.slice(0, max);
    const cut = Math.max(window.lastIndexOf('. '), window.lastIndexOf('! '), window.lastIndexOf('? '), window.lastIndexOf(', '), window.lastIndexOf('; '));
    const at = cut > max * 0.4 ? cut + 1 : window.lastIndexOf(' ') > 0 ? window.lastIndexOf(' ') : max;
    out.push(rest.slice(0, at).trim());
    rest = rest.slice(at).trim();
  }
  if (rest) out.push(rest);
  return out;
}

export type ChantStatus = 'idle' | 'playing' | 'paused';

export interface ChantState {
  status: ChantStatus;
  /** Index of the line being spoken, or -1. */
  line: number;
  /** 1-based round of `rounds`. */
  round: number;
  rounds: number;
  /** Set when the device voice failed. */
  error: boolean;
}

/** Platform voice: speak one piece of text and report when it ends. */
export interface ChantVoice {
  speak(text: string, handlers: { done: () => void; error: () => void }): void;
  cancel(): void;
}

export interface ChantEvents {
  /** Ring the bell (start and end of a chant). */
  onBell?: () => void;
}

/**
 * Reads a text line by line with chant-like pauses, repeating it `rounds` times.
 * Pause stops at the current line; play resumes from it.
 */
export class ChantSession {
  private gen = 0;
  private timer: unknown = null;
  private lines: ChantLine[];
  private state: ChantState;
  private listeners = new Set<() => void>();
  private pauseScale = 1;
  private bell = true;

  constructor(
    verses: ChantLine[][],
    private voice: ChantVoice,
    private events: ChantEvents,
    rounds = 1,
  ) {
    this.lines = verses.flat().filter((l) => l.speak);
    this.state = { status: 'idle', line: -1, round: 1, rounds, error: false };
  }

  get hasText() {
    return this.lines.length > 0;
  }

  /** For useSyncExternalStore. */
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = () => this.state;

  /** Multiplies every pause (slower speech → longer pauses). */
  setPauseScale(scale: number) {
    this.pauseScale = scale;
  }

  /** Ring the bell at the start and end (and leave a moment for it before the first line). */
  setBell(on: boolean) {
    this.bell = on;
  }

  setRounds(rounds: number) {
    this.set({ rounds, round: Math.min(this.state.round, rounds) });
  }

  play() {
    if (this.state.status === 'playing' || !this.lines.length) return;
    const fresh = this.state.status === 'idle';
    const pos = fresh ? 0 : Math.max(0, this.lines.findIndex((l) => l.index === this.state.line));
    this.set({ status: 'playing', error: false, round: fresh ? 1 : this.state.round, line: this.lines[pos].index });
    const g = ++this.gen;
    if (fresh && this.bell) {
      this.events.onBell?.();
      this.wait(g, 1800, () => this.say(g, pos));
    } else this.say(g, pos);
  }

  pause() {
    if (this.state.status !== 'playing') return;
    this.halt();
    this.set({ status: 'paused' });
  }

  stop() {
    this.halt();
    this.set({ status: 'idle', line: -1, round: 1 });
  }

  /** Stop for good (screen closed). */
  dispose() {
    this.halt();
  }

  private halt() {
    this.gen++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.voice.cancel();
  }

  private set(patch: Partial<ChantState>) {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((l) => l());
  }

  private wait(g: number, ms: number, then: () => void) {
    this.timer = setTimeout(() => {
      this.timer = null;
      if (g === this.gen) then();
    }, ms);
  }

  private say(g: number, pos: number) {
    const line = this.lines[pos];
    this.set({ line: line.index });
    const chunks = speechChunks(line.speak);
    const next = (i: number) => {
      if (g !== this.gen) return;
      if (i >= chunks.length) return this.after(g, pos);
      this.voice.speak(chunks[i], {
        done: () => next(i + 1),
        error: () => {
          if (g !== this.gen) return;
          this.halt();
          this.set({ status: 'idle', line: -1, round: 1, error: true });
        },
      });
    };
    next(0);
  }

  private after(g: number, pos: number) {
    const s = this.pauseScale;
    if (pos + 1 < this.lines.length) {
      const newVerse = this.lines[pos + 1].verse !== this.lines[pos].verse;
      return this.wait(g, (newVerse ? 1100 : 450) * s, () => this.say(g, pos + 1));
    }
    if (this.state.round < this.state.rounds) {
      this.set({ round: this.state.round + 1 });
      return this.wait(g, 1400 * s, () => this.say(g, 0));
    }
    // finished every round
    this.gen++;
    this.set({ status: 'idle', line: -1, round: 1 });
    if (this.bell) this.events.onBell?.();
  }
}
