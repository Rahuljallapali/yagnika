// Generates the chant backing sounds from scratch (no samples, no third-party audio):
//   tanpura.wav — a seamless tanpura drone loop (Pa · Sa · Sa · low Sa), tuned to C#
//   bell.wav    — a single temple-bell (ghanta) strike
// Output goes to apps/web/public/audio and apps/mobile/assets/audio.
// Run from apps/web:  node scripts/generate-chant-audio.mjs

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const OUT_DIRS = [resolve(here, '../public/audio'), resolve(here, '../../mobile/assets/audio')];
const RATE = 22050;

// Deterministic random numbers so every run produces identical files.
let seed = 20261215;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};

function wav(samples) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), i * 2);
  const h = Buffer.alloc(44);
  h.write('RIFF', 0);
  h.writeUInt32LE(36 + data.length, 4);
  h.write('WAVE', 8);
  h.write('fmt ', 12);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); // PCM
  h.writeUInt16LE(1, 22); // mono
  h.writeUInt32LE(RATE, 24);
  h.writeUInt32LE(RATE * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write('data', 36);
  h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

function normalize(buf, peakDb) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const g = Math.pow(10, peakDb / 20) / (peak || 1);
  for (let i = 0; i < buf.length; i++) buf[i] *= g;
  return buf;
}

/** Small Schroeder reverb. With `circular`, the loop is processed twice so the tail wraps seamlessly. */
function reverb(dry, mix, circular) {
  const combs = [1116, 1188, 1277, 1356].map((d) => ({ buf: new Float32Array(Math.round((d * RATE) / 44100)), i: 0 }));
  const aps = [556, 441].map((d) => ({ buf: new Float32Array(Math.round((d * RATE) / 44100)), i: 0 }));
  const out = new Float32Array(dry.length);
  const passes = circular ? 2 : 1;
  for (let p = 0; p < passes; p++) {
    for (let n = 0; n < dry.length; n++) {
      const x = dry[n] * 0.25;
      let s = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.buf[c.i] = x + y * 0.8;
        c.i = (c.i + 1) % c.buf.length;
        s += y;
      }
      for (const a of aps) {
        const y = a.buf[a.i];
        a.buf[a.i] = s + y * 0.5;
        a.i = (a.i + 1) % a.buf.length;
        s = y - s * 0.5;
      }
      out[n] = dry[n] * (1 - mix) + s * mix;
    }
  }
  return out;
}

// ---------------------------------------------------------------- tanpura
function tanpura() {
  const SA = 138.59; // C#3
  const CYCLE = 5.6; // seconds per round of four strings
  const ROUNDS = 2;
  const len = Math.round(CYCLE * ROUNDS * RATE);
  const out = new Float32Array(len);
  const strings = [
    { f: SA * 0.75, at: 0.0, amp: 0.9 }, // Pa (below Sa)
    { f: SA, at: 1.25, amp: 0.85 }, // Sa
    { f: SA * 1.0012, at: 2.5, amp: 0.85 }, // Sa (a hair sharp — the beating gives life)
    { f: SA * 0.5, at: 3.75, amp: 1.0 }, // low Sa (kharaj)
  ];
  const RING = 9; // seconds each pluck is rendered for (wraps around the loop)
  for (let r = 0; r < ROUNDS; r++) {
    for (const s of strings) {
      const start = Math.round((r * CYCLE + s.at) * RATE);
      const maxH = Math.floor(6500 / s.f);
      const partials = [];
      for (let h = 1; h <= maxH; h++) {
        partials.push({
          h,
          f: s.f * h * (1 + (rand() - 0.5) * 0.0008),
          ph: rand() * Math.PI * 2,
          lfo: 0.15 + rand() * 0.5,
          lph: rand() * Math.PI * 2,
        });
      }
      const n = Math.round(RING * RATE);
      for (let k = 0; k < n; k++) {
        const t = k / RATE;
        const env = Math.min(1, t / 0.012) * Math.exp(-t / 3.4);
        // Jawari: the bridge makes a band of overtones bloom and sweep upward after each pluck.
        const centre = 2.5 + 13 * (1 - Math.exp(-t / 1.6));
        let v = 0;
        for (const p of partials) {
          const bump = Math.exp(-(((p.h - centre) / 3.2) ** 2));
          const a = (0.32 + 0.9 * bump) / Math.pow(p.h, 0.75);
          const wobble = 1 + 0.12 * Math.sin(2 * Math.PI * p.lfo * t + p.lph);
          v += a * wobble * Math.sin(2 * Math.PI * p.f * t + p.ph);
        }
        out[(start + k) % len] += v * env * s.amp;
      }
    }
  }
  return normalize(reverb(out, 0.28, true), -3);
}

// ---------------------------------------------------------------- bell
function bell() {
  const F0 = 520;
  const DUR = 6.5;
  const len = Math.round(DUR * RATE);
  const out = new Float32Array(len);
  // Inharmonic brass partials; close pairs beat slowly like a cast temple bell.
  const partials = [
    { r: 0.5, a: 0.35, d: 4.5 },
    { r: 1.0, a: 1.0, d: 3.6 },
    { r: 1.0035, a: 0.7, d: 3.4 },
    { r: 2.41, a: 0.55, d: 2.4 },
    { r: 2.415, a: 0.4, d: 2.2 },
    { r: 3.93, a: 0.42, d: 1.5 },
    { r: 5.62, a: 0.3, d: 1.0 },
    { r: 7.48, a: 0.2, d: 0.7 },
    { r: 9.85, a: 0.12, d: 0.45 },
  ].map((p) => ({ ...p, ph: rand() * Math.PI * 2 }));
  let lp = 0;
  for (let k = 0; k < len; k++) {
    const t = k / RATE;
    const fadeOut = Math.min(1, (DUR - t) / 0.4);
    let v = 0;
    for (const p of partials) v += p.a * Math.exp(-t / p.d) * Math.sin(2 * Math.PI * F0 * p.r * t + p.ph);
    // the clapper strike: a very short bright noise burst
    const noise = rand() * 2 - 1;
    lp += 0.35 * (noise - lp);
    v += (noise - lp) * 0.9 * Math.exp(-t / 0.006);
    out[k] = v * Math.min(1, t / 0.002) * fadeOut;
  }
  return normalize(reverb(out, 0.22, false), -2);
}

const files = { 'tanpura.wav': wav(tanpura()), 'bell.wav': wav(bell()) };
for (const dir of OUT_DIRS) {
  mkdirSync(dir, { recursive: true });
  for (const [name, data] of Object.entries(files)) {
    writeFileSync(resolve(dir, name), data);
    console.log(`${resolve(dir, name)}  ${(data.length / 1024).toFixed(0)} KB`);
  }
}
