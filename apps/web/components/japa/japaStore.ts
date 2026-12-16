'use client';

import { JAPA_INITIAL, japaParse, japaTap, todayIST, type JapaState } from '@yagnika/shared';

/**
 * The japa count lives in localStorage (no account needed) and is shared by every component and
 * tab through a tiny external store, read with useSyncExternalStore.
 */
const KEY = 'yagnika:japa';
let state: JapaState = JAPA_INITIAL;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    state = japaParse(JSON.parse(window.localStorage.getItem(KEY) ?? 'null'));
  } catch {
    state = JAPA_INITIAL;
  }
}

function onStorage(e: StorageEvent) {
  if (e.key !== KEY) return;
  loaded = false;
  load();
  listeners.forEach((l) => l());
}

export function subscribeJapa(listener: () => void) {
  load();
  if (listeners.size === 0) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

export const japaSnapshot = () => {
  load();
  return state;
};
export const japaServerSnapshot = () => JAPA_INITIAL;

export function setJapa(next: JapaState) {
  state = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode / storage full — the count still works for this visit
  }
  listeners.forEach((l) => l());
}

// ---- feedback -------------------------------------------------------------------------------

let bell: HTMLAudioElement | null = null;
let wakeLock: WakeLockSentinel | null = null;

function ring() {
  try {
    bell ??= new Audio('/audio/bell.wav');
    bell.currentTime = 0;
    bell.volume = 0.7;
    void bell.play().catch(() => undefined);
  } catch {
    // no audio support
  }
}

/** Keeps the screen on while counting (released by the browser when the tab is hidden). */
function keepAwake() {
  if (wakeLock && !wakeLock.released) return;
  if (!('wakeLock' in navigator)) return;
  navigator.wakeLock.request('screen').then(
    (l) => {
      wakeLock = l;
    },
    () => undefined,
  );
}

/** One repetition, with the bell and a buzz when a mala completes. */
export function countBead() {
  const { state: next, round } = japaTap(state, todayIST());
  setJapa(next);
  keepAwake();
  if (round) {
    if (next.sound) ring();
    if (next.vibrate) navigator.vibrate?.([80, 60, 80]);
  } else if (next.vibrate) {
    navigator.vibrate?.(12);
  }
}
