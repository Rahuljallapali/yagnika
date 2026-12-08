/**
 * Default artwork for poojas and samagri items.
 *
 * Until an admin uploads a real photo, every pooja and every samagri product is shown with a
 * designed, language-neutral illustration generated here from code. Pure string building:
 * no DOM, no randomness (output is a pure function of the slug), no text, no fonts.
 *
 * The SVG uses only elements that react-native-svg's `SvgXml` understands (svg, g, path,
 * circle, ellipse, rect, linearGradient, radialGradient, stop, defs + transform attributes),
 * and every gradient id is prefixed with a slug-derived id so several inline SVGs can share
 * a page without clashing.
 */
import { colors } from './brand';
import { poojaDeityImage } from './deity-images';

export interface PoojaArtInput {
  slug: string;
  deity: string;
  categorySlug?: string | null;
}
export interface SamagriArtInput {
  slug: string;
  category: string;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// Tiny SVG toolkit
// ─────────────────────────────────────────────────────────────────────────────────────────

const n = (v: number): string => String(Math.round(v * 10) / 10);

function hash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Seeded PRNG (mulberry32) so "scatter" details are stable for a given slug. */
function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const stop = (o: number, c: string, a?: number): string =>
  `<stop offset="${o}" stop-color="${c}"${a === undefined ? '' : ` stop-opacity="${a}"`}/>`;
const linV = (id: string, s: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${s}</linearGradient>`;
const linH = (id: string, s: string): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0">${s}</linearGradient>`;

const GRADS = {
  gold: (id: string) => linV(id, stop(0, '#FCD34D') + stop(0.55, colors.gold) + stop(1, colors.goldDeep)),
  flame: (id: string) =>
    `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">${stop(0, colors.vermilion) + stop(0.45, colors.saffron) + stop(1, colors.gold)}</linearGradient>`,
  fire: (id: string) =>
    `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">${stop(0.6, '#FCD34D') + stop(0.8, colors.saffron) + stop(1, colors.vermilion)}</radialGradient>`,
  copper: (id: string) => linV(id, stop(0, '#F4A672') + stop(0.55, '#C2410C') + stop(1, '#7C2D12')),
  brass: (id: string) => linV(id, stop(0, '#FDE68A') + stop(0.5, colors.marigold) + stop(1, '#92400E')),
  silver: (id: string) => linV(id, stop(0, '#FFFFFF') + stop(0.5, '#E7E5E4') + stop(1, '#A8A29E')),
  stone: (id: string) => linH(id, stop(0, '#78716C') + stop(0.45, '#44403C') + stop(1, '#1C1917')),
  leaf: (id: string) => linV(id, stop(0, '#84CC16') + stop(1, '#3F6212')),
  lotus: (id: string) => linV(id, stop(0, '#FCE7F3') + stop(0.5, '#F472B6') + stop(1, '#BE185D')),
  red: (id: string) => linV(id, stop(0, '#EF4444') + stop(1, colors.vermilion)),
  saffron: (id: string) => linV(id, stop(0, '#FDBA74') + stop(0.6, colors.saffron) + stop(1, colors.saffronDark)),
  water: (id: string) => linV(id, stop(0, '#E0F2FE') + stop(1, '#38BDF8')),
  wood: (id: string) => linV(id, stop(0, '#C08443') + stop(1, '#7C3F12')),
  blue: (id: string) => linV(id, stop(0, '#3554C4') + stop(1, '#1E2A6E')),
  cream: (id: string) => linV(id, stop(0, '#FFFBEB') + stop(1, '#F5D08A')),
  earth: (id: string) => linV(id, stop(0, '#B07A3C') + stop(1, '#6B3A12')),
  clay: (id: string) => linV(id, stop(0, '#DE8556') + stop(1, '#8A3A16')),
  /** white-to-black sheen laid over a flat colour to give it volume */
  shade: (id: string) =>
    linH(id, stop(0, '#FFFFFF', 0.4) + stop(0.38, '#FFFFFF', 0) + stop(0.62, '#000000', 0) + stop(1, '#000000', 0.22)),
};
type GradKey = keyof typeof GRADS;

interface Ctx {
  u(k: GradKey): string;
  rnd: () => number;
}

function makeCtx(id: string, seed: number): Ctx & { defs(): string } {
  const used = new Set<GradKey>();
  return {
    u(k) {
      used.add(k);
      return `url(#${id}${k.slice(0, 2)})`;
    },
    rnd: seeded(seed),
    defs() {
      let s = '';
      used.forEach((k) => (s += GRADS[k](id + k.slice(0, 2))));
      return s;
    },
  };
}

const tr = (x: number, y: number, s = 1, r = 0): string =>
  `translate(${n(x)} ${n(y)})${r ? ` rotate(${n(r)})` : ''}${s !== 1 ? ` scale(${n(s)})` : ''}`;
const g = (t: string, body: string, extra = ''): string => `<g transform="${t}"${extra}>${body}</g>`;
const p = (d: string, fill: string, extra = ''): string => `<path d="${d}" fill="${fill}"${extra}/>`;
const st = (d: string, stroke: string, w: number, extra = ''): string =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${n(w)}" stroke-linecap="round"${extra}/>`;
const ci = (x: number, y: number, r: number, fill: string, extra = ''): string =>
  `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"${extra}/>`;
const el = (x: number, y: number, rx: number, ry: number, fill: string, extra = ''): string =>
  `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(rx)}" ry="${n(ry)}" fill="${fill}"${extra}/>`;
const rc = (x: number, y: number, w: number, h: number, r: number, fill: string, extra = ''): string =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${n(r)}"` : ''} fill="${fill}"${extra}/>`;
const op = (o: number): string => ` opacity="${o}"`;
const dots = (stroke: string, w: number, gap: number, o = 1): string =>
  ` stroke="${stroke}" stroke-width="${n(w)}" stroke-dasharray="0.1 ${n(gap)}" stroke-linecap="round"${o < 1 ? ` stroke-opacity="${o}"` : ''}`;
/** flat colour + sheen overlay */
const sh = (c: Ctx, d: string, fill: string): string => p(d, fill) + p(d, c.u('shade'));
const shRc = (c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string): string =>
  rc(x, y, w, h, r, fill) + rc(x, y, w, h, r, c.u('shade'));
const shCi = (c: Ctx, x: number, y: number, r: number, fill: string): string => ci(x, y, r, fill) + ci(x, y, r, c.u('shade'));
const shEl = (c: Ctx, x: number, y: number, rx: number, ry: number, fill: string): string =>
  el(x, y, rx, ry, fill) + el(x, y, rx, ry, c.u('shade'));
const pol = (r: number, deg: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [r * Math.cos(a), r * Math.sin(a)];
};

// ─────────────────────────────────────────────────────────────────────────────────────────
// Shared shapes (lamp geometry comes straight from the logo mark)
// ─────────────────────────────────────────────────────────────────────────────────────────

const FLAME = 'M60 12C71 28 77 40 73 54C70 63 64 67 60 67C56 67 50 63 47 54C43 40 49 28 60 12Z';
const CORE = 'M60 34C65 42 67 50 64 56C63 59 61.5 60.5 60 60.5C58.5 60.5 57 59 56 56C53 50 55 42 60 34Z';
const BOWL = 'M28 70H92C90 82 77 90 60 90C43 90 30 82 28 70Z';
const PETALS: [string, string][] = [
  ['M56 92C44 92 34 96 26 102C36 104 48 100 56 92Z', colors.saffron],
  ['M64 92C76 92 86 96 94 102C84 104 72 100 64 92Z', colors.saffron],
  ['M58 91C50 94 44 100 42 108C50 106 56 100 58 91Z', colors.saffronDark],
  ['M62 91C70 94 76 100 78 108C70 106 64 100 62 91Z', colors.saffronDark],
  ['M60 90C54 98 54 106 60 112C66 106 66 98 60 90Z', colors.vermilion],
];

/** flame whose base centre sits at (x, y) */
const flame = (c: Ctx, x: number, y: number, s: number): string =>
  g(tr(x - 60 * s, y - 67 * s, s), p(FLAME, c.u('flame')) + p(CORE, colors.sand));

/** brass diya; (x, y) is the centre of the rim */
const diya = (c: Ctx, x: number, y: number, s: number): string =>
  g(
    tr(x - 60 * s, y - 70 * s, s),
    p(FLAME, c.u('flame')) +
      p(CORE, colors.sand) +
      rc(59, 63, 2, 8, 1, colors.sandalwood) +
      p(BOWL, c.u('gold')) +
      st('M28 70H92', colors.sandalwood, 2.5),
  );

/** the logo's lotus-petal fan; (x, y) is the top centre */
const petals = (x: number, y: number, s: number): string =>
  g(tr(x - 60 * s, y - 91 * s, s), PETALS.map(([d, f]) => p(d, f)).join(''));

/**
 * Re-emit an absolute path made only of M/L/Q/C/Z commands with every point rotated by `a`
 * degrees (clockwise), scaled by `s` and moved by (dx, dy). Lets us merge many rotated copies
 * of a shape into one compact <path> instead of one <g transform> per copy.
 */
function xf(d: string, a: number, s = 1, dx = 0, dy = 0): string {
  const r = (a * Math.PI) / 180;
  const cs = Math.cos(r) * s;
  const sn = Math.sin(r) * s;
  const tok = d.match(/[A-Za-z]|-?\d*\.?\d+/g) ?? [];
  let out = '';
  let pend: number | null = null;
  for (const t of tok) {
    if (/[A-Za-z]/.test(t)) {
      out += t;
      continue;
    }
    const v = parseFloat(t);
    if (pend === null) pend = v;
    else {
      const x = pend * cs - v * sn + dx;
      const y = pend * sn + v * cs + dy;
      out += (/[\dZ]$/.test(out) && !out.endsWith('Z') ? ' ' : '') + n(x) + ' ' + n(y);
      pend = null;
    }
  }
  return out;
}

const leafD = (len: number, w: number): string =>
  `M0 0C${n(w)} ${n(-len * 0.25)} ${n(w * 0.85)} ${n(-len * 0.7)} 0 ${n(-len)}C${n(-w * 0.85)} ${n(-len * 0.7)} ${n(-w)} ${n(-len * 0.25)} 0 0Z`;
/** leaf growing from (x, y) towards angle `a` (0 = straight up, clockwise degrees) */
const leaf = (x: number, y: number, len: number, w: number, a: number, fill: string, rib = true): string =>
  p(xf(leafD(len, w), a, 1, x, y), fill) +
  (rib ? st(xf(`M0 -2L0 ${n(-len * 0.82)}`, a, 1, x, y), '#FFFFFF', 0.9, ' stroke-opacity=".35"') : '');

const marigold = (x: number, y: number, r: number): string =>
  ci(x, y, r * 0.78, '#EA580C', ` stroke="#EA580C" stroke-width="${n(r * 0.44)}" stroke-dasharray="${n(r * 0.26)} ${n(r * 0.18)}"`) +
  ci(x, y, r * 0.5, '#F59E0B', ` stroke="#F59E0B" stroke-width="${n(r * 0.28)}" stroke-dasharray="${n(r * 0.18)} ${n(r * 0.14)}"`) +
  ci(x, y, r * 0.2, '#FCD34D');

const flower5 = (x: number, y: number, r: number, petal: string, centre: string, rot = 0): string => {
  let s = '';
  for (let i = 0; i < 5; i++)
    s += el(0, -r * 0.52, r * 0.4, r * 0.55, petal, ` transform="rotate(${i * 72 + rot})"`);
  return g(tr(x, y), s + ci(0, 0, r * 0.24, centre));
};
const hibiscus = (x: number, y: number, r: number, rot = 0): string =>
  flower5(x, y, r, '#DC2626', '#FCD34D', rot) + st(`M${n(x)} ${n(y)}l${n(r * 0.5)} ${n(-r * 0.5)}`, '#FCD34D', 1.4);
const jasmine = (x: number, y: number, r: number, rot = 0): string => flower5(x, y, r, '#FFFFFF', '#FDE68A', rot);

const coin = (c: Ctx, x: number, y: number, r: number): string =>
  ci(x, y, r, c.u('gold')) + ci(x, y, r * 0.7, 'none', ` stroke="${colors.goldDeep}" stroke-width="${n(r * 0.12)}" stroke-opacity=".55"`);
/** stack of coins seen from the side; (x, y) bottom centre */
const coinStack = (c: Ctx, x: number, y: number, rx: number, k: number): string => {
  let s = '';
  for (let i = 0; i < k; i++) s += el(x, y - i * rx * 0.3, rx, rx * 0.32, colors.goldDeep) + el(x, y - i * rx * 0.3 - rx * 0.08, rx, rx * 0.3, c.u('gold'));
  return s;
};

const MODAK = 'M0 -42C6 -32 22 -24 22 -11C22 -2 13 2 0 2C-13 2 -22 -2 -22 -11C-22 -24 -6 -32 0 -42Z';
const modak = (c: Ctx, x: number, y: number, s: number): string =>
  g(tr(x, y, s), sh(c, MODAK, c.u('cream')) + st('M0 -40C-5 -28 -13 -18 -13 0M0 -40C5 -28 13 -18 13 0M0 -40V1', '#C98A3C', 1, ' stroke-opacity=".6"'));

const durva = (x: number, y: number, dir: number, s = 1): string =>
  [-72, -52, -34, -16]
    .map((a, i) => leaf(x, y, (40 - i * 4) * s, 2.6 * s, a * dir, i % 2 ? '#65A30D' : '#4D7C0F', false))
    .join('');

const bilva = (x: number, y: number, s: number, a = 0): string =>
  g(tr(x, y, s, a), leaf(0, 0, 18, 7, -42, '#4D7C0F') + leaf(0, 0, 18, 7, 42, '#4D7C0F') + leaf(0, 0, 24, 8.5, 0, '#3F6212'));

const LOTUS_PETAL = 'M0 0C-13 -14 -14 -38 0 -58C14 -38 13 -14 0 0Z';
/** fan-style lotus; (x, y) is the base point */
const lotus = (c: Ctx, x: number, y: number, s: number): string => {
  const ring = (angles: number[], k: number) => angles.map((a) => xf(LOTUS_PETAL, a, k * s, x, y)).join('');
  return (
    p(ring([-80, -54, -27, 0, 27, 54, 80], 1), '#FBCFE8') +
    p(ring([-60, -30, 0, 30, 60], 0.84), c.u('lotus')) +
    p(ring([-36, 0, 36], 0.6), '#EC4899')
  );
};

const crescent = (x: number, y: number, s: number, a: number, fill: string, extra = ''): string =>
  g(tr(x, y, s, a), p('M6 -30A30 30 0 1 0 6 30A19 30 0 0 1 6 -30Z', fill, extra));

const sparkle = (x: number, y: number, s: number, fill: string, o = 1): string =>
  g(tr(x, y, s), p('M0 -8Q1.2 -1.2 8 0Q1.2 1.2 0 8Q-1.2 1.2 -8 0Q-1.2 -1.2 0 -8Z', fill), o < 1 ? op(o) : '');

/** Kalash. (x, y) is the base centre; unscaled height ≈ 116 with coconut. */
interface KalashOpts {
  metal?: 'copper' | 'brass' | 'gold' | 'silver';
  leaves?: boolean;
  coconut?: boolean;
  saree?: boolean;
  band?: boolean;
}
function kalash(c: Ctx, x: number, y: number, s: number, o: KalashOpts = {}): string {
  const metal = c.u(o.metal ?? 'copper');
  let b = '';
  if (o.leaves !== false) {
    // mango leaves, merged per shade so the markup stays small
    const L = (a: number, len: number) => xf(leafD(len, 8), a, 1, a < 0 ? -10 : 10, -70);
    b += p(L(-66, 40) + L(-14, 42) + L(38, 44), '#4D7C0F') + p(L(-38, 44) + L(14, 42) + L(66, 40), '#65A30D');
    if (s >= 0.8)
      b += st([-66, -38, -14, 14, 38, 66].map((a) => xf('M0 -2L0 -32', a, 1, a < 0 ? -10 : 10, -70)).join(''), '#FFFFFF', 0.9, ' stroke-opacity=".35"');
  }
  if (o.coconut !== false)
    b +=
      sh(c, 'M0 -114C12 -108 20 -98 20 -86C20 -76 12 -70 0 -70C-12 -70 -20 -76 -20 -86C-20 -98 -12 -108 0 -114Z', '#9A5B2E') +
      st('M0 -113l-5 -8M0 -113l5 -8M0 -113v-10', '#7C4A21', 1.6) +
      st('M-12 -90Q0 -84 12 -90', '#7C4A21', 1, ' stroke-opacity=".5"');
  const body = 'M-24 -66C-24 -58 -50 -50 -50 -27C-50 -8 -34 0 -22 0H22C34 0 50 -8 50 -27C50 -50 24 -58 24 -66Z';
  b += p(body, metal) + p(body, c.u('shade'));
  b += rc(-29, -75, 58, 10, 4, metal) + rc(-29, -75, 58, 10, 4, c.u('shade'));
  if (o.saree) {
    b +=
      p('M-49 -38Q0 -26 49 -38C53 -22 49 -6 34 0H-34C-49 -6 -53 -22 -49 -38Z', c.u('red')) +
      st('M-49 -36Q0 -24 49 -36', '#FCD34D', 3) +
      st('M-40 -4Q0 2 40 -4', '#FCD34D', 2.4, ' stroke-dasharray="0.1 5"') +
      st('M-22 -64Q0 -36 22 -64', '#FCD34D', 2.6) +
      ci(0, -48, 5, c.u('gold')) +
      ci(0, -48, 2, '#DC2626');
  } else if (o.band !== false) {
    b += st('M-48 -34Q0 -24 48 -34', '#B91C1C', 3.2) + st('M-48 -28Q0 -18 48 -28', '#FCD34D', 1.6, ' stroke-dasharray="0.1 5"');
    b += ci(0, -44, 6, '#FACC15') + ci(0, -44, 3, '#B91C1C');
  }
  return g(tr(x, y, s), b);
}

/** Trishul centred on its staff; tip at y -100, foot at y 92 (unscaled). */
function trishul(c: Ctx, x: number, y: number, s: number, o: { cloth?: boolean; damaru?: boolean } = {}): string {
  const gold = c.u('gold');
  const side = 'M-46 -96C-38 -80 -38 -66 -30 -56C-22 -47 -12 -46 -4 -46V-38C-18 -38 -32 -42 -40 -52C-50 -64 -52 -80 -46 -96Z';
  let b =
    rc(-3.5, -42, 7, 134, 3.5, gold) +
    p('M0 -100C7 -86 9 -72 5 -58V-40H-5V-58C-9 -72 -7 -86 0 -100Z', gold) +
    p(side, gold) +
    g('scale(-1 1)', p(side, gold)) +
    rc(-10, -44, 20, 7, 3, colors.goldDeep) +
    el(0, -31, 7, 5, gold) +
    ci(0, -74, 3, '#B91C1C');
  if (o.cloth)
    b +=
      p('M-5 -30C-32 -26 -44 -4 -36 26C-30 6 -18 -10 -3 -20Z', c.u('red')) +
      p('M5 -30C28 -24 38 -6 32 16C26 2 16 -10 3 -20Z', c.u('red')) +
      st('M-36 26C-30 6 -18 -10 -3 -20', '#FCD34D', 1.6) +
      st('M32 16C26 2 16 -10 3 -20', '#FCD34D', 1.6) +
      ci(0, -27, 6.5, '#B91C1C');
  if (o.damaru)
    b += g(
      tr(0, -12),
      st('M0 -4C8 2 10 12 4 18', '#92400E', 1.2) +
        ci(4, 19, 2.6, '#92400E') +
        p('M-17 -11V11L0 2L17 11V-11L0 -2Z', '#B45309') +
        st('M-17 -11V11M17 -11V11', '#FEF3C7', 3) +
        st('M-12 0H12', '#FCD34D', 2),
    );
  return g(tr(x, y, s), b);
}

/** Wheel with spokes; optional ring of flames (Sudarshana). */
function chakra(c: Ctx, x: number, y: number, r: number, flames = 0): string {
  let b = '';
  if (flames) {
    const r0 = r * 0.9;
    const r1 = r * 1.42;
    const d = Math.PI / flames;
    let path = '';
    for (let i = 0; i < flames; i++) {
      const a = (i * 2 * Math.PI) / flames;
      const P = (rr: number, aa: number) => `${n(rr * Math.cos(aa))} ${n(rr * Math.sin(aa))}`;
      path += `M${P(r0, a - d)}Q${P(r0 + (r1 - r0) * 0.55, a - d * 0.85)} ${P(r1, a + d * 0.3)}Q${P(r0 + (r1 - r0) * 0.45, a + d * 0.7)} ${P(r0, a + d)}Z`;
    }
    b += p(path, c.u('fire'));
  }
  let spokes = '';
  for (let i = 0; i < 12; i++) {
    const [ax, ay] = pol(r * 0.24, i * 30);
    const [bx, by] = pol(r * 0.78, i * 30);
    spokes += `M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}`;
  }
  b +=
    ci(0, 0, r, c.u('gold')) +
    ci(0, 0, r * 0.8, '#C2410C') +
    ci(0, 0, r * 0.9, 'none', dots('#FEF3C7', r * 0.07, r * 0.16)) +
    st(spokes, '#FCD34D', r * 0.075) +
    ci(0, 0, r * 0.26, c.u('gold')) +
    ci(0, 0, r * 0.1, '#991B1B');
  return g(tr(x, y), b);
}

const SHANKHA =
  'M0 -44C9 -36 24 -20 24 0C24 18 13 31 5 44H-5C-15 30 -24 14 -24 -2C-24 -20 -10 -36 0 -44Z';
const shankha = (c: Ctx, x: number, y: number, s: number, a = 0): string =>
  g(
    tr(x, y, s, a),
    sh(c, SHANKHA, '#FFFBF2') +
      st('M-13 -26Q0 -33 13 -26M-18 -15Q0 -24 18 -15M-21 -3Q0 -12 21 -3', '#D6B58A', 1.6) +
      st('M7 -6C19 4 16 24 3 40', colors.goldDeep, 2.4) +
      rc(-6, 42, 12, 5, 2, c.u('gold')) +
      ci(0, -44, 3, c.u('gold')),
  );

/** Srivaishnava namam on a blue temple-niche medallion. (x, y) = centre of niche. */
const namam = (c: Ctx, x: number, y: number, s: number): string =>
  g(
    tr(x, y, s),
    p('M-38 62V-38C-38 -76 38 -76 38 -38V62Z', c.u('gold')) +
      p('M-31 58V-36C-31 -66 31 -66 31 -36V58Z', c.u('blue')) +
      p('M-21 -46V6C-21 21 -11 30 0 30C11 30 21 21 21 6V-46H12V4C12 13 7 19 0 19C-7 19 -12 13 -12 4V-46Z', '#FFFFFF') +
      rc(-3.2, -52, 6.4, 66, 3.2, '#DC2626') +
      st('M-24 46H24', '#FCD34D', 2, ' stroke-dasharray="0.1 6"'),
  );

const crowD =
  'M-30 -25L-20 -29C-18 -35 -9 -37 -4 -32C4 -33 15 -29 24 -23L37 -18L23 -15C17 -9 7 -8 -1 -10C-9 -12 -14 -18 -17 -22Z';
const crow = (x: number, y: number, s: number): string =>
  g(
    tr(x, y, s),
    p(crowD, '#292524') +
      st('M-2 -24C6 -24 14 -20 20 -16', '#57534E', 1.4) +
      st('M-3 -10L-5 0M3 -10L3 0', '#292524', 1.6) +
      ci(-14, -29, 1.2, '#D6D3D1'),
  );

/** brass/copper lota; (x, y) is the base centre, height ≈ 70 */
const lota = (c: Ctx, x: number, y: number, s: number, metal: GradKey = 'copper', a = 0, top?: string): string =>
  g(
    tr(x, y, s, a),
    sh(c, 'M-20 -58C-20 -52 -40 -46 -40 -26C-40 -8 -26 0 -14 0H14C26 0 40 -8 40 -26C40 -46 20 -52 20 -58Z', c.u(metal)) +
      el(0, -60, 25, 6, c.u(metal)) +
      el(0, -60, 19, 4, top ?? '#7C2D12'),
  );

const bananaLeaf = (c: Ctx, x: number, y: number, s: number, a = 0): string =>
  g(
    tr(x, y, s, a),
    p('M-100 4C-70 -26 60 -30 100 -6C64 26 -60 30 -100 4Z', c.u('leaf')) +
      st('M-96 3C-40 -4 40 -6 98 -6', '#D9F99D', 1.6) +
      st('M-60 -12L-48 0M-30 -16L-18 -2M0 -18L12 -4M30 -18L42 -5M60 -16L70 -6M-60 18L-48 2M-30 20L-18 2M0 20L12 0M30 18L42 -2', '#365314', 0.8, ' stroke-opacity=".5"'),
  );

/** small dehusked coconut (base at 0,0) and its fibre tuft */
const NUT = 'M0 -36C10 -30 16 -22 16 -12C16 -4 10 0 0 0C-10 0 -16 -4 -16 -12C-16 -22 -10 -30 0 -36Z';
const TUFT = 'M0 -35l-3 -5M0 -35l0 -6M0 -35l3 -5';

/** banana plant; (x, y) is the base of the trunk, leaves droop towards `dir` (±1). Height ≈ 150·s */
const bananaPlant = (c: Ctx, x: number, y: number, s: number, dir: number): string =>
  g(
    tr(x, y, s) + (dir < 0 ? ' scale(-1 1)' : ''),
    p('M-9 0L-6 -96H6L9 0Z', c.u('leaf')) +
      st('M-3 -6V-90M3 -10V-80', '#D9F99D', 1.2, ' stroke-opacity=".5"') +
      p('M0 -94C-4 -122 2 -142 10 -152C14 -132 10 -112 2 -94Z', '#65A30D') +
      p('M0 -90C-18 -122 -56 -128 -76 -104C-66 -92 -46 -86 -26 -86C-14 -86 -6 -88 -2 -86Z', '#4D7C0F') +
      p('M0 -94C18 -138 70 -142 96 -110C86 -94 62 -86 40 -86C22 -86 10 -88 2 -86Z', c.u('leaf')) +
      st('M0 -92C24 -118 64 -120 94 -108M-2 -88C-22 -108 -52 -110 -74 -102', '#D9F99D', 1.4, ' stroke-opacity=".7"') +
      st('M20 -108l2 18M40 -114l0 26M60 -116l-2 26M78 -114l-3 20M-20 -102l-1 14M-40 -106l0 18M-58 -106l1 14', '#365314', 1, ' stroke-opacity=".35"'),
  );

const betelLeaf = (x: number, y: number, s: number, a: number): string =>
  g(
    tr(x, y, s, a),
    p('M0 -2C-8 -10 -26 -8 -26 -26C-26 -42 -10 -52 0 -66C10 -52 26 -42 26 -26C26 -8 8 -10 0 -2Z', '#4D7C0F') +
      st('M0 -4V-60M0 -20C-8 -24 -14 -32 -16 -40M0 -20C8 -24 14 -32 16 -40M0 -36C-5 -40 -8 -46 -9 -50M0 -36C5 -40 8 -46 9 -50', '#A3E635', 1, ' stroke-opacity=".6"'),
  );

// ─────────────────────────────────────────────────────────────────────────────────────────
// Pooja motifs — drawn around (0, 0) inside roughly [-105, 105] × [-110, 95]; ground at y ≈ 92
// ─────────────────────────────────────────────────────────────────────────────────────────

type Motif = (c: Ctx) => string;

const mDiya: Motif = (c) =>
  petals(0, 66, 1.6) + diya(c, 0, 34, 1.6) + marigold(-80, 72, 13) + marigold(80, 72, 13) + jasmine(-64, 86, 8) + jasmine(64, 86, 8, 30);

const mGanesha: Motif = (c) =>
  durva(-50, 56, 1) +
  durva(50, 56, -1) +
  el(0, 87, 34, 7, c.u('gold')) +
  p('M-10 58H10L16 85H-16Z', c.u('gold')) +
  el(0, 58, 78, 14, c.u('gold')) +
  el(0, 55, 70, 9, '#FDE68A') +
  modak(c, 0, -8, 1.08) +
  modak(c, -23, 23, 1.12) +
  modak(c, 23, 23, 1.12) +
  modak(c, -46, 56, 1.15) +
  modak(c, 46, 56, 1.15) +
  modak(c, 0, 58, 1.15) +
  hibiscus(52, -34, 20, 10) +
  leaf(40, -22, 22, 7, -120, '#4D7C0F');

type LingaVariant = 'rudra' | 'abhi' | 'nyasa' | 'kedara' | 'uma' | 'aradhana';
function linga(c: Ctx, v: LingaVariant): string {
  let s = '';
  if (v === 'rudra') s += trishul(c, -72, -4, 0.8, { damaru: true });
  if (v === 'uma') s += crescent(-2, -84, 0.62, -100, '#FEF3C7', ` stroke="${colors.gold}" stroke-width="2.4"`);
  s += p('M-66 74H66L74 92H-74Z', '#44403C');
  s += p('M60 52L106 58V67L64 72Z', '#57534E') + st('M68 59L102 62', '#292524', 2);
  s += p('M-76 58V70A76 16 0 0 0 76 70V58Z', '#57534E');
  s += el(0, 58, 76, 16, '#7C746E') + el(0, 58, 60, 11, '#6B6560');
  if (v === 'nyasa') s += st('M-38 50A38 10 0 0 1 38 50', '#7C2D12', 6, ' stroke-dasharray="0.1 7"');
  if (v === 'kedara') s += st('M-30 12A30 8 0 0 1 30 12', '#FACC15', 3);
  s += p('M-25 58V-30C-25 -64 25 -64 25 -30V58A25 7 0 0 1 -25 58Z', c.u('stone'));
  s += st('M-20 -24Q0 -19 20 -24M-20 -15Q0 -10 20 -15M-20 -6Q0 -1 20 -6', '#F5F5F4', 3.4) + ci(0, -14, 4.4, '#DC2626');
  if (v === 'abhi' || v === 'nyasa') {
    s +=
      st('M-18 -104L-6 -132M18 -104L6 -132', colors.goldDeep, 1.4) +
      sh(c, 'M-22 -104C-27 -96 -24 -84 -12 -79H12C24 -84 27 -96 22 -104Z', '#C2410C') +
      el(0, -104, 22, 4.5, '#F4A672') +
      st('M0 -78V-60', '#BAE6FD', 4.5) +
      st('M0 -78V-60', '#FFFFFF', 2.4) +
      p('M-14 -54C-15 -46 -13 -38 -11 -30C-9 -38 -8 -46 -8 -54Z', '#FFFFFF', op(0.85)) +
      p('M9 -56C8 -50 9 -44 11 -38C13 -44 14 -50 14 -56Z', '#FFFFFF', op(0.85)) +
      ci(-34, -54, 2.4, '#BAE6FD') +
      ci(36, -50, 2, '#BAE6FD') +
      ci(-28, -66, 1.6, '#BAE6FD') +
      bilva(-46, 62, 0.9, -60) +
      marigold(42, 64, 8);
  } else s += bilva(0, -56, 1, 0);
  if (v === 'nyasa') s += st('M-38 50A38 10 0 0 0 38 50', '#7C2D12', 6, ' stroke-dasharray="0.1 7"') + ci(0, 60, 5, '#7C2D12');
  if (v === 'kedara')
    s +=
      st('M-30 12A30 8 0 0 0 30 12', '#FACC15', 3) +
      ci(-18, 18, 3, '#DC2626') +
      ci(0, 20, 3.4, '#DC2626') +
      ci(18, 18, 3, '#DC2626') +
      diya(c, -94, 78, 0.42) +
      diya(c, 96, 84, 0.42) +
      marigold(-40, 64, 8) +
      marigold(40, 64, 8);
  if (v === 'uma')
    s +=
      st('M-25 -8Q0 34 25 -8', '#FFFFFF', 5, ' stroke-dasharray="0.1 6"') +
      st('M-25 -8Q0 34 25 -8', '#4D7C0F', 1, ' stroke-opacity=".4"') +
      hibiscus(-42, 62, 11) +
      hibiscus(40, 64, 10, 20);
  if (v === 'aradhana')
    s += bilva(-46, 64, 0.9, -70) + bilva(46, 66, 0.9, 70) + marigold(-20, 68, 7) + marigold(22, 70, 7) + jasmine(0, 72, 6);
  if (v === 'rudra') s += marigold(-40, 64, 8) + marigold(40, 64, 8);
  return s;
}

const mVishnu: Motif = (c) =>
  petals(0, 66, 1.4) +
  namam(c, 0, 0, 1) +
  shankha(c, -76, -4, 0.95, -14) +
  chakra(c, 78, -6, 30, 10) +
  leaf(-46, 70, 22, 6, -50, '#3F6212') +
  leaf(-46, 70, 18, 5, -20, '#4D7C0F') +
  leaf(46, 70, 22, 6, 50, '#3F6212') +
  leaf(46, 70, 18, 5, 20, '#4D7C0F') +
  ci(-46, 52, 3, '#7E22CE') +
  ci(46, 52, 3, '#7E22CE');

const mSudarshana: Motif = (c) => petals(0, 72, 1.3) + chakra(c, 0, -14, 58, 16);

const mLakshmi: Motif = (c) => {
  let s = el(-46, 86, 40, 8, '#4D7C0F') + el(48, 88, 38, 7, '#3F6212') + lotus(c, 0, 80, 1.5);
  // a gentle stream of gold coins pouring into the lotus
  for (const [x, y, r, a] of [
    [-4, -102, 5.5, -20],
    [6, -86, 6.5, 15],
    [-6, -68, 7.5, -12],
    [7, -49, 8.5, 18],
    [-3, -28, 9.5, -8],
    [0, -6, 11, 4],
  ] as const)
    s +=
      el(x, y + 1.6, r, r * 0.5, colors.goldDeep, ` transform="rotate(${a} ${x} ${y})"`) +
      el(x, y, r, r * 0.48, c.u('gold'), ` transform="rotate(${a} ${x} ${y})"`);
  s += sparkle(-30, -60, 0.7, colors.gold) + sparkle(30, -86, 0.6, colors.gold) + sparkle(28, -30, 0.5, colors.saffron);
  return s + coinStack(c, -84, 80, 13, 4) + coin(c, -64, 84, 7) + coinStack(c, 84, 80, 13, 3) + coin(c, 66, 86, 6);
};

const mVaralakshmi: Motif = (c) => petals(0, 76, 1.5) + kalash(c, 0, 78, 1.28, { metal: 'brass', saree: true }) + marigold(-80, 80, 11) + marigold(80, 80, 11);

const mDevi: Motif = (c) =>
  trishul(c, 0, -2, 0.98, { cloth: true }) + lotus(c, 0, 92, 0.85) + hibiscus(-64, 78, 14, 10) + hibiscus(64, 80, 13, 40);

const mNavaratri: Motif = (c) => {
  let s = trishul(c, 0, -22, 0.78, { cloth: true }) + lotus(c, 0, 58, 0.62);
  // nine little lamps for the nine nights, drawn as three merged paths
  let fl = '';
  let core = '';
  let bowl = '';
  for (let i = 0; i < 9; i++) {
    const [x, y0] = pol(98, 12 + i * 19.5);
    const y = y0 - 12;
    fl += xf('M0 -24C5 -16 8 -9 6 -4C5 -1 2 0 0 0C-2 0 -5 -1 -6 -4C-8 -9 -5 -16 0 -24Z', 0, 1, x, y);
    core += xf('M0 -13C2 -9 3 -6 2 -4C1 -2 -1 -2 -2 -4C-3 -6 -2 -9 0 -13Z', 0, 1, x, y);
    bowl += xf('M-11 0L11 0C10 6 6 8 0 8C-6 8 -10 6 -11 0Z', 0, 1, x, y);
  }
  return s + p(fl, colors.saffron) + p(core, colors.sandDeep) + p(bowl, colors.marigold) + st(bowl.replace(/C[^Z]*Z/g, ''), colors.sandalwood, 1.6);
};

const mHanuman: Motif = (c) => {
  const gold = c.u('gold');
  return (
    ci(0, -50, 56, colors.saffron, op(0.14)) +
    p('M0 -112C3 -104 6 -98 6 -93H-6C-6 -98 -3 -104 0 -112Z', gold) +
    sh(c, 'M0 -93C24 -93 40 -73 40 -50C40 -26 24 -11 0 -11C-24 -11 -40 -26 -40 -50C-40 -73 -24 -93 0 -93Z', colors.gold) +
    st('M-22 -87C-34 -67 -34 -34 -22 -15M22 -87C34 -67 34 -34 22 -15M0 -93V-11', colors.goldDeep, 2, ' stroke-opacity=".45"') +
    st('M-40 -50Q0 -40 40 -50', colors.goldDeep, 3) +
    st('M-38 -44Q0 -34 38 -44', '#DC2626', 2, ' stroke-dasharray="0.1 6"') +
    rc(-12, -13, 24, 10, 3, colors.goldDeep) +
    shRc(c, -6, -4, 12, 86, 4, colors.gold) +
    rc(-8, 14, 16, 5, 2, colors.goldDeep) +
    rc(-8, 40, 16, 5, 2, colors.goldDeep) +
    rc(-8, 66, 16, 5, 2, colors.goldDeep) +
    el(0, 86, 11, 7, colors.goldDeep) +
    betelLeaf(-34, 90, 0.75, -58) +
    betelLeaf(34, 90, 0.75, 58) +
    marigold(-66, 80, 11) +
    marigold(66, 80, 11)
  );
};

const GRAHA = ['#16A34A', '#F8FAFC', '#E2E8F0', '#FACC15', '', '#DC2626', '#A16207', '#1E3A8A', '#57534E'];
const mNavagraha: Motif = (c) => {
  let s = rc(-84, -92, 168, 168, 10, c.u('red')) + rc(-76, -84, 152, 152, 6, '#FFF7E6');
  s += st('M-25.3 -84V68M25.3 -84V68M-76 -33.3H76M-76 17.3H76', colors.gold, 2);
  GRAHA.forEach((col, i) => {
    const x = -50.7 + (i % 3) * 50.7;
    const y = -58.7 + Math.floor(i / 3) * 50.7;
    if (!col) {
      s += ci(x, y, 19, 'none', ` stroke="${colors.saffron}" stroke-width="6" stroke-dasharray="2.4 2.6"`) + shCi(c, x, y, 15, '#EA580C');
    } else s += shCi(c, x, y, 14, col) + ci(x, y, 14, 'none', ` stroke="${colors.goldDeep}" stroke-width="1" stroke-opacity=".5"`);
  });
  return s + petals(0, 78, 1.1);
};

const mNakshatra: Motif = (c) => {
  const pts: [number, number][] = [
    [-8, -96],
    [26, -84],
    [54, -62],
    [70, -30],
    [88, -4],
    [56, 6],
  ];
  let s = crescent(-52, -46, 1.25, 20, c.u('gold'));
  s += st('M' + pts.map(([x, y]) => `${x} ${y}`).join('L'), colors.goldDeep, 1, ' stroke-opacity=".5" stroke-dasharray="3 3"');
  pts.forEach(([x, y], i) => (s += sparkle(x, y, i % 2 ? 0.8 : 1.15, i % 2 ? colors.goldDeep : colors.saffron)));
  return s + sparkle(-90, 20, 0.7, colors.gold) + sparkle(12, -50, 0.6, colors.gold) + petals(0, 74, 1.4) + diya(c, 0, 50, 1.1);
};

type HomamEmblem = 'sruva' | 'trishul' | 'rudra' | 'modak';
function homam(c: Ctx, e: HomamEmblem): string {
  let s = '';
  if (e === 'trishul') s += trishul(c, 0, -30, 0.66, { cloth: true });
  if (e === 'rudra') s += trishul(c, 0, -30, 0.66, { damaru: true });
  s += st('M-46 22L34 -4M46 22L-34 -4M-20 24L22 4', '#78350F', 6);
  s += flame(c, -62, 22, 0.7) + flame(c, 62, 22, 0.7) + flame(c, -32, 22, 1.15) + flame(c, 32, 22, 1.15) + flame(c, 0, 24, 1.75);
  s += ci(-24, -84, 2.4, colors.gold) + ci(30, -96, 2, colors.gold) + ci(50, -62, 2.6, colors.saffron) + ci(-50, -56, 2, colors.saffron);
  s +=
    p('M-86 18H86L82 30H-82Z', '#E8915A') +
    p('M-80 30H80L70 50H-70Z', '#C2410C') +
    p('M-68 50H68L58 68H-58Z', '#9A3412') +
    p('M-56 68H56L46 88H-46Z', '#7C2D12') +
    st('M-74 40H74', '#FCD34D', 2, ' stroke-dasharray="0.1 7" stroke-opacity=".8"') +
    st('M-60 59H60', '#FCD34D', 2, ' stroke-dasharray="0.1 7" stroke-opacity=".6"');
  if (e === 'sruva')
    s += st('M104 -50L58 -16', '#7C3F12', 5) + el(54, -13, 10, 5.5, '#9A5B2E', ' transform="rotate(-36 54 -13)"') + ci(50, -4, 2.6, '#FCD34D');
  if (e === 'modak') s += modak(c, -98, 86, 0.6) + modak(c, -78, 88, 0.6) + modak(c, 96, 86, 0.6) + durva(78, 88, -1, 0.6);
  return s;
}

const mHouse: Motif = (c) => {
  let s = rc(-70, -14, 140, 104, 2, '#FFF7E6') + rc(-70, -14, 140, 104, 2, c.u('shade'));
  s += sh(c, 'M-90 -8L0 -80L90 -8Z', '#C2410C') + st('M-90 -8L0 -80L90 -8', '#7C2D12', 4) + ci(0, -84, 5, c.u('gold'));
  s += ci(0, -44, 11, '#FDE68A') + ci(0, -44, 6, colors.saffron);
  for (const x of [-48, 48]) s += rc(x - 11, 4, 22, 28, 3, '#7C2D12') + rc(x - 8, 7, 16, 22, 2, '#FCD34D', op(0.85)) + st(`M${x} 7V29`, '#7C2D12', 1.5);
  s += p('M-20 90V34A20 20 0 0 1 20 34V90Z', c.u('wood')) + st('M0 16V90', '#451A03', 1.6) + ci(-5, 60, 2, '#FCD34D') + ci(5, 60, 2, '#FCD34D');
  s += st('M-30 18Q0 28 30 18', '#7C2D12', 1.4);
  for (let i = 0; i < 7; i++) {
    const x = -27 + i * 9;
    const y = 18 + 10 * (1 - Math.pow((x / 30), 2)) * 0.95;
    s += i % 2 ? marigold(x, y + 2, 3.6) : leaf(x, y, 13, 3.6, 180, '#4D7C0F', false);
  }
  s += rc(-26, 86, 52, 6, 2, '#D6B58A');
  s += kalash(c, -42, 90, 0.3, { metal: 'brass' }) + kalash(c, 42, 90, 0.3, { metal: 'brass' });
  s += el(0, 96, 70, 5, 'none', dots(colors.saffronDark, 3, 7, 0.9));
  return s;
};

const mBhoomi: Motif = (c) => {
  let s = p('M-98 92C-74 40 -34 28 0 28C34 28 74 40 98 92Z', c.u('earth'));
  s += st('M-60 60l4 -8l4 8M60 56l4 -8l4 8', '#65A30D', 2) + leaf(-80, 82, 14, 4, -30, '#4D7C0F', false) + leaf(82, 84, 14, 4, 30, '#4D7C0F', false);
  const brick = (x: number, y: number) =>
    rc(x - 21, y - 14, 42, 14, 2, '#B45309') + rc(x - 21, y - 14, 42, 4, 2, '#D97757') + ci(x, y - 7, 2.6, '#FACC15') + ci(x, y - 7, 1.3, '#B91C1C');
  s += brick(-22, 44) + brick(22, 44) + brick(0, 30);
  s += g(tr(0, 16, 1.25), sh(c, NUT, '#9A5B2E') + st(TUFT, '#7C4A21', 1.3) + ci(0, -14, 3, '#B91C1C'));
  s += kalash(c, -64, 58, 0.46, { metal: 'copper' }) + kalash(c, 64, 58, 0.46, { metal: 'copper' });
  s += marigold(-26, 62, 7) + marigold(26, 64, 7) + marigold(0, 70, 6);
  for (const [x, col] of [
    [-40, '#DC2626'],
    [-20, '#16A34A'],
    [0, '#2563EB'],
    [20, '#F8FAFC'],
    [40, '#FACC15'],
  ] as const)
    s += ci(x, 82, 3.4, col, ` stroke="${colors.sandalwood}" stroke-width=".6"`);
  return s;
};

const mBusiness: Motif = (c) =>
  g(
    tr(-18, 4, 1, -6),
    rc(-48, -62, 96, 124, 6, '#7F1D1D') +
      shRc(c, -44, -66, 92, 124, 6, '#B91C1C') +
      rc(-36, -58, 76, 108, 3, 'none', ` stroke="${colors.gold}" stroke-width="2"`) +
      st('M-44 -48H-36M-44 -20H-36M-44 8H-36M-44 36H-36', '#FEF3C7', 2.4) +
      ci(2, -4, 16, '#FACC15') +
      ci(2, -4, 7, '#B91C1C') +
      ci(2, -4, 22, 'none', dots(colors.gold, 2.4, 6)),
  ) +
  coinStack(c, 64, 86, 18, 6) +
  coin(c, 46, 50, 10) +
  coinStack(c, 86, 90, 12, 3) +
  diya(c, -74, 80, 0.5) +
  marigold(-48, 82, 8) +
  marigold(20, 86, 8);

const garland = (x: number, y: number, rx: number, ry: number): string =>
  el(x, y, rx, ry, 'none', ` stroke="#EA580C" stroke-width="13"`) +
  el(x, y, rx, ry, 'none', ` stroke="#F59E0B" stroke-width="10" stroke-dasharray="0.1 9" stroke-linecap="round"`) +
  el(x, y, rx, ry, 'none', ` stroke="#B91C1C" stroke-width="4" stroke-dasharray="0.1 18" stroke-linecap="round"`);

const mVivaham: Motif = (c) => {
  let s = garland(-30, -26, 46, 56) + garland(30, -26, 46, 56);
  s += st('M-30 32Q0 86 30 32', '#1C1917', 4.2, ' stroke-dasharray="0.1 5"') + st('M-30 32Q0 86 30 32', colors.gold, 1);
  s += ci(-8, 66, 8, c.u('gold')) + ci(8, 66, 8, c.u('gold')) + ci(-8, 66, 3, '#B91C1C') + ci(8, 66, 3, '#B91C1C');
  const r = c.rnd;
  let grains = '';
  for (let i = 0; i < 22; i++) {
    const [x, y] = [-96 + r() * 192, 50 + r() * 42];
    if (Math.abs(x) < 34 && y < 80) continue;
    grains += `M${n(x)} ${n(y)}l${n(2 + r() * 2)} ${n(r() * 2 - 1)}`;
  }
  return s + st(grains, '#EAB308', 3) + leaf(-30, 30, 16, 5, 160, '#4D7C0F') + leaf(30, 30, 16, 5, -160, '#4D7C0F');
};

function mandap(c: Ctx, crest: 'namam' | 'shiva' | 'lotus'): string {
  let s = '';
  for (const d of [-1, 1]) {
    s += rc(d * 72 - 6, -56, 12, 148, 5, c.u('leaf'));
    s += leaf(d * 72, -54, 46, 13, d * 28, '#4D7C0F') + leaf(d * 72, -54, 40, 11, d * 68, '#65A30D');
  }
  s += st('M-88 -50Q0 -116 88 -50', c.u('saffron'), 12) + st('M-84 -42Q0 -104 84 -42', '#FCD34D', 3, ' stroke-dasharray="0.1 7"');
  s += st('M-66 -38Q-33 -4 0 -40Q33 -4 66 -38', '#F59E0B', 7, ' stroke-dasharray="0.1 7"');
  if (crest === 'namam') s += namam(c, 0, -86, 0.34);
  if (crest === 'shiva') s += crescent(0, -86, 0.42, -90, '#FEF3C7') + trishul(c, 0, -84, 0.2);
  if (crest === 'lotus') s += lotus(c, 0, -76, 0.32);
  s += garland(-17, 14, 22, 28).replace(/stroke-width="13"/, 'stroke-width="8"') + garland(17, 14, 22, 28).replace(/stroke-width="13"/, 'stroke-width="8"');
  s += rc(-60, 70, 120, 10, 3, c.u('gold')) + rc(-70, 80, 140, 10, 3, c.u('brass'));
  s += kalash(c, -46, 70, 0.26, { metal: 'brass' }) + kalash(c, 46, 70, 0.26, { metal: 'brass' });
  return s;
}

const mEngagement: Motif = (c) =>
  betelLeaf(-28, 40, 1.05, -38) +
  betelLeaf(0, 36, 1.1, 0) +
  betelLeaf(28, 40, 1.05, 38) +
  el(0, 66, 96, 24, c.u('gold')) +
  el(0, 62, 86, 17, '#FDE68A') +
  g(tr(-46, 54), sh(c, 'M0 -34C10 -28 16 -20 16 -10C16 -2 10 2 0 2C-10 2 -16 -2 -16 -10C-16 -20 -10 -28 0 -34Z', '#9A5B2E')) +
  ci(-6, 60, 13, 'none', ` stroke="${colors.goldDeep}" stroke-width="5"`) +
  ci(-6, 60, 13, 'none', ` stroke="#FCD34D" stroke-width="2.4"`) +
  ci(-6, 47, 4, '#DC2626') +
  ci(20, 58, 11, 'none', ` stroke="${colors.goldDeep}" stroke-width="4.5"`) +
  ci(20, 58, 11, 'none', ` stroke="#FCD34D" stroke-width="2"`) +
  ci(20, 47, 3.4, '#16A34A') +
  ci(46, 64, 6, '#9A5B2E') +
  ci(58, 58, 5.4, '#8B4A22') +
  ci(52, 52, 5, '#9A5B2E') +
  marigold(-70, 58, 8) +
  marigold(70, 62, 7);

const mCradle: Motif = (c) =>
  st('M-58 -100L-70 -6M-34 -100L-40 -6M58 -100L70 -6M34 -100L40 -6', colors.goldDeep, 2) +
  rc(-62, -106, 124, 8, 4, c.u('wood')) +
  p('M-70 -12Q0 -26 70 -12V0H-70Z', c.u('saffron')) +
  el(-36, -10, 22, 9, '#FFF7E6') +
  sh(c, 'M-86 -8H86C82 28 54 46 0 46C-54 46 -82 28 -86 -8Z', '#9A5B2E') +
  st('M-80 4Q0 22 80 4', colors.gold, 2.6) +
  st('M-74 14Q0 34 74 14', '#FCD34D', 3, ' stroke-dasharray="0.1 8"') +
  st('M-70 -2Q-35 26 0 -2Q35 26 70 -2', '#F59E0B', 6, ' stroke-dasharray="0.1 6"') +
  st('M0 46V60', colors.goldDeep, 1.4) +
  ci(0, 66, 7, c.u('gold')) +
  ci(0, 66, 3, '#DC2626') +
  el(0, 88, 70, 4, colors.sandalwood, op(0.1));

const foot = (x: number, y: number, s: number, flip: number): string =>
  g(
    tr(x, y, s) + ` scale(${flip} 1)`,
    p('M0 0C8 0 12 10 11 22C10 32 6 38 0 38C-6 38 -10 30 -9 20C-8 8 -6 0 0 0Z', '#DC2626') +
      ci(-6, -6, 3.2, '#DC2626') +
      ci(0, -8, 2.6, '#DC2626') +
      ci(5, -7, 2.2, '#DC2626') +
      ci(9, -4, 1.9, '#DC2626') +
      ci(12, 0, 1.6, '#DC2626'),
  );

const mAnnaprasana: Motif = (c) =>
  bananaLeaf(c, 0, 66, 1) +
  foot(-11, -86, 0.55, -1) +
  foot(11, -86, 0.55, 1) +
  sh(c, 'M-46 10H46C44 42 24 58 0 58C-24 58 -44 42 -46 10Z', '#D6D3D1') +
  el(0, 10, 46, 11, '#E7E5E4') +
  el(0, 10, 40, 8, '#FDF2D0') +
  ci(-14, 9, 2.4, '#B45309') +
  ci(10, 11, 2.4, '#B45309') +
  ci(2, 6, 2, '#7C2D12') +
  ci(-4, 12, 2, '#F59E0B') +
  g(tr(42, -8, 1, 40), el(0, 0, 9, 6, c.u('silver')) + rc(-2, 4, 4, 44, 2, c.u('silver'))) +
  marigold(-64, 50, 9) +
  marigold(70, 48, 8);

const mVeena: Motif = (c) =>
  g(
    tr(4, -16, 1, -30),
    rc(-64, -6, 156, 12, 4, c.u('wood')) +
      st('M-40 -2H90M-40 2H90', '#FEF3C7', 0.8) +
      st('M-20 -6V6M0 -6V6M20 -6V6M40 -6V6M60 -6V6', colors.gold, 1.6) +
      shCi(c, -76, 2, 38, '#9A4A1E') +
      ci(-76, 2, 26, 'none', dots('#FCD34D', 2.4, 6)) +
      ci(-76, 2, 10, '#7C2D12') +
      st('M48 8V18', '#7C2D12', 3) +
      shCi(c, 48, 32, 16, '#9A4A1E') +
      p('M92 -6C104 -10 110 -4 106 6C102 12 96 8 92 6Z', c.u('gold')) +
      st('M80 -6V-12M86 -6V-12', colors.goldDeep, 3),
  ) +
  g(
    tr(18, 74),
    shRc(c, -60, -12, 120, 9, 2, '#9A5B2E') +
      rc(-56, -4, 112, 8, 1, '#F2E2B8') +
      st('M-52 -1H52M-52 2H52', '#D6B58A', 0.8) +
      shRc(c, -60, 4, 120, 9, 2, '#9A5B2E') +
      st('M-14 -14V14M14 -14V14', '#DC2626', 1.6),
  ) +
  lotus(c, -78, 90, 0.32);

const mUpanayanam: Motif = (c) =>
  rc(-58, -96, 9, 188, 4, c.u('wood')) +
  leaf(-54, -94, 22, 9, -40, '#4D7C0F') +
  leaf(-54, -94, 26, 10, 0, '#3F6212') +
  leaf(-54, -94, 22, 9, 40, '#4D7C0F') +
  g(
    tr(-22, -10, 1, -26),
    el(0, 0, 40, 68, 'none', ` stroke="#CA8A04" stroke-width="9" stroke-opacity=".45"`) +
      el(0, 0, 40, 68, 'none', ` stroke="#FEF3C7" stroke-width="6.4"`) +
      el(0, 0, 37.6, 65.6, 'none', ` stroke="#EAB308" stroke-width="1.6"`) +
      el(0, 0, 40, 68, 'none', ` stroke="#EAB308" stroke-width="1.6"`) +
      el(0, 0, 42.4, 70.4, 'none', ` stroke="#CA8A04" stroke-width="1.2"`) +
      ci(0, 69, 9, '#FEF3C7', ` stroke="#CA8A04" stroke-width="2"`) +
      st('M-4 66q4 -4 8 0q-4 6 -8 0', '#CA8A04', 1.6),
  ) +
  g(
    tr(62, 90),
    st('M-18 -44C-22 -64 22 -64 18 -44', colors.goldDeep, 3) +
      st('M24 -26C34 -30 40 -38 44 -44', colors.goldDeep, 5) +
      sh(c, 'M-12 -46H12C14 -40 30 -36 30 -20C30 -6 18 0 0 0C-18 0 -30 -6 -30 -20C-30 -36 -14 -40 -12 -46Z', colors.gold),
  ) +
  marigold(-24, 84, 8);

const PADUKA = 'M0 -70C18 -70 24 -50 22 -26C20 0 22 30 20 50C18 66 10 74 0 74C-10 74 -18 66 -20 50C-22 30 -20 0 -22 -26C-24 -50 -18 -70 0 -70Z';
const paduka = (c: Ctx, x: number, y: number, a: number): string =>
  g(
    tr(x, y, 0.95, a),
    p(PADUKA, c.u('wood')) +
      p(PADUKA, 'none', ` stroke="${colors.gold}" stroke-width="3"`) +
      el(0, -36, 9, 4, '#451A03', op(0.3)) +
      rc(-3, -50, 6, 14, 2, c.u('silver')) +
      ci(0, -50, 7, c.u('silver')) +
      ci(0, 30, 5, '#FCD34D', op(0.6)),
  );

const mGuru: Motif = (c) =>
  ci(0, 0, 86, 'none', dots('#FFFFFF', 7, 9, 0.9)) +
  paduka(c, -30, 2, -6) +
  paduka(c, 30, 2, 6) +
  marigold(-74, 50, 10) +
  marigold(74, 50, 10) +
  marigold(-80, -30, 8) +
  marigold(80, -30, 8) +
  hibiscus(0, 84, 10);

const darbha = (x: number, y: number, dir: number): string =>
  [-30, -18, -8, 4, 14]
    .map((a, i) => leaf(x + i * 3 * dir, y, 70 - i * 6, 2, a * dir, i % 2 ? '#A3A35A' : '#84914A', false))
    .join('');

const mTarpanam =
  (withCrow: boolean): Motif =>
  (c) => {
    let s = darbha(-74, 72, 1);
    s += g(tr(-36, -32, 1, 48), lota(c, 0, 30, 0.9, 'copper', 0, '#38BDF8'));
    s += st('M-6 -48C10 -40 22 -12 22 40', '#BAE6FD', 6) + st('M-6 -48C10 -40 22 -12 22 40', '#FFFFFF', 2.4, ' stroke-opacity=".8"');
    s += el(18, 66, 74, 18, c.u('copper')) + el(18, 62, 64, 12, c.u('water'));
    for (const [x, y] of [
      [-20, 62],
      [-6, 66],
      [44, 60],
      [56, 64],
      [36, 68],
      [-30, 58],
      [64, 58],
    ] as const)
      s += el(x, y, 2.2, 1.4, '#1C1917');
    s += el(22, 62, 13, 3.6, 'none', ` stroke="#84914A" stroke-width="2.6"`);
    s += ci(22, 52, 3, '#FFFFFF', op(0.8)) + ci(14, 46, 2, '#FFFFFF', op(0.7));
    if (withCrow) s += st('M44 -74H102', '#78350F', 3) + crow(74, -74, 1);
    return s;
  };

const pinda = (c: Ctx, x: number, y: number): string =>
  shCi(c, x, y, 17, '#FFF8EE') +
  ci(x - 6, y - 4, 1.4, '#1C1917') +
  ci(x + 5, y - 8, 1.2, '#1C1917') +
  ci(x + 2, y + 4, 1.3, '#1C1917') +
  ci(x - 3, y + 9, 1.1, '#1C1917');

const mPinda: Motif = (c) =>
  bananaLeaf(c, 0, 52, 1) +
  st('M-70 46L70 30M-70 54L70 40', '#84914A', 2) +
  pinda(c, -38, 36) +
  pinda(c, 0, 32) +
  pinda(c, 38, 30) +
  lota(c, -66, 44, 0.6, 'copper') +
  st('M72 -76H104', '#78350F', 3) +
  crow(84, -76, 0.9) +
  st('M-58 50l2 -1M-20 52l2 -1M18 48l2 -1M56 40l2 -1M-50 56l2 0M64 46l2 0', '#1C1917', 2);

const mSwayampakam: Motif = (c) =>
  bananaLeaf(c, 0, 62, 1.05) +
  lota(c, -60, 50, 0.58, 'brass', 0, '#FDE68A') +
  g(tr(62, 50, 1.05), sh(c, NUT, '#9A5B2E') + st(TUFT, '#7C4A21', 1.3)) +
  g(tr(-30, 64, 0.62), sh(c, 'M-44 0C-36 -26 -16 -36 0 -36C16 -36 36 -26 44 0Z', '#EAB308') + st('M-20 -16l.1 0M4 -26l.1 0M18 -10l.1 0M-6 -8l.1 0', '#CA8A04', 4)) +
  g(tr(14, 66, 0.82), sh(c, 'M-44 0C-36 -30 -16 -42 0 -42C16 -42 36 -30 44 0Z', '#FAF6EE') + st('M-24 -12l3 -1M-10 -26l3 1M8 -20l3 -1M22 -10l3 1M-4 -6l3 -1M10 -34l2 2', '#E7DCC8', 2.6)) +
  g(tr(58, 66, 0.72, -24), sh(c, 'M-24 0C-24 -10 -12 -14 0 -14C14 -14 26 -8 26 0C26 8 14 12 0 12C-12 12 -24 8 -24 0Z', '#6B21A8') + p('M-24 0C-30 -4 -32 -10 -28 -14C-26 -8 -24 -4 -20 -2Z', '#4D7C0F')) +
  shCi(c, 44, 72, 7, '#DC2626') +
  st('M70 74C78 72 86 70 90 64', '#16A34A', 3.4);

const mAbhishekam: Motif = (c) =>
  g(tr(-44, -40, 1, 56), lota(c, 0, 30, 0.95, 'copper', 0, '#FFFFFF')) +
  st('M-14 -58C4 -54 14 -30 12 8', '#E0F2FE', 7) +
  st('M-14 -58C4 -54 14 -30 12 8', '#FFFFFF', 3.4) +
  sh(c, 'M-80 40H80C76 72 46 88 0 88C-46 88 -76 72 -80 40Z', colors.gold) +
  el(0, 40, 80, 14, c.u('brass')) +
  el(0, 40, 72, 10, c.u('water')) +
  lotus(c, 8, 42, 0.5) +
  ci(-30, 26, 2.4, '#BAE6FD') +
  ci(34, 22, 2, '#BAE6FD') +
  ci(-22, 14, 1.6, '#BAE6FD') +
  jasmine(-46, 40, 6) +
  jasmine(50, 42, 5, 30) +
  ci(56, 38, 3, '#DC2626');

const slab = (c: Ctx, x: number, y: number, w: number, h: number, d: number, fill: string, border?: string): string => {
  const dy = d * 0.6;
  let s =
    rc(x, y, w, h, 0, fill) +
    p(`M${x} ${y}L${x + d} ${y - dy}H${x + w + d}L${x + w} ${y}Z`, fill) +
    p(`M${x} ${y}L${x + d} ${y - dy}H${x + w + d}L${x + w} ${y}Z`, '#FFFFFF', op(0.28)) +
    p(`M${x + w} ${y}L${x + w + d} ${y - dy}V${y + h - dy}L${x + w} ${y + h}Z`, fill) +
    p(`M${x + w} ${y}L${x + w + d} ${y - dy}V${y + h - dy}L${x + w} ${y + h}Z`, '#000000', op(0.2)) +
    rc(x, y, w, h, 0, c.u('shade'));
  if (border)
    s +=
      rc(x, y + h - h * 0.3, w, h * 0.16, 0, border) +
      p(`M${x + w} ${y + h * 0.7}L${x + w + d} ${y + h * 0.7 - dy}V${y + h * 0.86 - dy}L${x + w} ${y + h * 0.86}Z`, border, op(0.8));
  return s;
};

const mVastram: Motif = (c) =>
  slab(c, -74, 56, 130, 26, 22, '#15803D', colors.gold) +
  slab(c, -70, 30, 126, 26, 20, '#B91C1C', colors.gold) +
  slab(c, -66, 4, 122, 26, 18, '#EAB308', '#B91C1C') +
  st('M-40 -10Q0 -26 46 -10', '#F59E0B', 9, ' stroke-dasharray="0.1 8"') +
  el(0, -6, 46, 9, 'none', ` stroke="#EA580C" stroke-width="10" stroke-dasharray="0.1 9" stroke-linecap="round"`) +
  ci(0, 18, 5, '#FACC15') +
  ci(0, 18, 2.4, '#B91C1C') +
  marigold(-86, 80, 9) +
  jasmine(88, 86, 7);

const banana = (x: number, y: number, s: number, a: number): string =>
  g(tr(x, y, s, a), p('M-30 0C-20 14 20 14 30 -4C32 -8 30 -10 27 -8C18 2 -16 4 -28 -6Z', '#FACC15') + p('M-30 0L-34 -4L-28 -6Z', '#713F12') + st('M-26 2C-10 10 12 8 26 -3', '#CA8A04', 1));

const mSatyanarayana: Motif = (c) => {
  let s = bananaPlant(c, -82, 92, 1.02, -1) + bananaPlant(c, 82, 92, 1.02, 1);
  s += st('M-82 -70Q-41 -40 0 -64Q41 -40 82 -70', '#F59E0B', 7, ' stroke-dasharray="0.1 7"');
  s += p('M-34 24H34L42 50H-42Z', c.u('gold')) + rc(-38, 20, 76, 6, 3, colors.goldDeep);
  s += namam(c, 0, -22, 0.6);
  s += el(0, 80, 76, 14, BOWL_BACK.brass) + el(0, 76, 76, 14, c.u('gold')) + el(0, 74, 66, 9, '#FDE68A');
  s += g(tr(0, 54, 0.62), heapBowl(c, '#F2B33D', 'smooth', '', undefined, 'silver'));
  s += ci(-8, 40, 1.8, '#FFF7E6') + ci(6, 36, 1.8, '#FFF7E6') + ci(12, 44, 1.6, '#7C2D12');
  s += leaf(0, 36, 13, 4, -40, '#3F6212') + leaf(0, 36, 13, 4, 40, '#3F6212') + leaf(0, 36, 15, 4.4, 0, '#4D7C0F');
  s += banana(-50, 74, 0.72, -18) + banana(52, 74, 0.72, 198);
  return s;
};

const mVratham =
  (sprinkle: boolean): Motif =>
  (c) => {
    let s = el(0, 86, 64, 11, c.u('brass')) + sh(c, 'M-50 84C-40 70 -20 66 0 66C20 66 40 70 50 84Z', '#FFF8EE');
    s += st('M-36 80l3 -1M-20 74l3 1M0 78l3 -1M20 72l3 1M34 80l3 -1', '#E7DCC8', 2.2);
    s += kalash(c, 0, 72, 1.25, { metal: 'copper' });
    s += diya(c, -84, 80, 0.48) + diya(c, 84, 80, 0.48);
    if (sprinkle)
      s +=
        leaf(58, -60, 34, 8, 60, '#4D7C0F') +
        [
          [70, -36],
          [86, -48],
          [80, -20],
          [96, -30],
          [64, -18],
        ]
          .map(([x, y]) => p(`M${x} ${y - 6}C${x + 3} ${y - 2} ${x + 4} ${y} ${x + 4} ${y + 2}C${x + 4} ${y + 5} ${x - 4} ${y + 5} ${x - 4} ${y + 2}C${x - 4} ${y} ${x - 3} ${y - 2} ${x} ${y - 6}Z`, '#38BDF8'))
          .join('');
    return s;
  };

const mVel: Motif = (c) =>
  rc(-4, -40, 8, 132, 4, c.u('gold')) +
  sh(c, 'M0 -106C24 -80 30 -56 0 -34C-30 -56 -24 -80 0 -106Z', colors.gold) +
  st('M0 -98V-40', colors.goldDeep, 2) +
  ci(0, -60, 4, '#B91C1C') +
  rc(-10, -40, 20, 7, 3, colors.goldDeep) +
  p('M-4 -30C-24 -22 -30 -6 -26 14C-20 0 -12 -12 -2 -20Z', c.u('red')) +
  lotus(c, 0, 92, 0.8);

// ─────────────────────────────────────────────────────────────────────────────────────────
// Pooja → motif mapping: exact slug, then slug keyword, then deity keyword, then category
// ─────────────────────────────────────────────────────────────────────────────────────────

const POOJA_BY_SLUG: Record<string, Motif> = {
  'ganapathi-pooja': mGanesha,
  'lakshmi-devi-pooja': mLakshmi,
  'durga-pooja': mDevi,
  'kedareswara-vratham': (c) => linga(c, 'kedara'),
  'satyanarayana-puja': mSatyanarayana,
  'uma-maheshwara-vratham': (c) => linga(c, 'uma'),
  'varalakshmi-vratham': mVaralakshmi,
  aksharabhyasam: mVeena,
  annaprasana: mAnnaprasana,
  'anjaneya-swamy-abhishekam': mHanuman,
  upanayanam: mUpanayanam,
  'guru-pooja': mGuru,
  'griha-pravesh': mHouse,
  homam: (c) => homam(c, 'sruva'),
  'chandi-homam': (c) => homam(c, 'trishul'),
  'srinivasa-kalyanam': (c) => mandap(c, 'namam'),
  kalyanam: (c) => mandap(c, 'lotus'),
  vivaham: mVivaham,
  'parvathi-parameswara-kalyanam': (c) => mandap(c, 'shiva'),
  'nakshatra-shanti': mNakshatra,
  'navagraha-shanti': mNavagraha,
  namakaranam: mCradle,
  nischitartham: mEngagement,
  punyahavachanam: mVratham(true),
  abhishekam: mAbhishekam,
  'rudra-homam': (c) => homam(c, 'rudra'),
  rudrabhishekam: (c) => linga(c, 'abhi'),
  'maha-nyasa-rudrabhishekam': (c) => linga(c, 'nyasa'),
  'business-inauguration-pooja': mBusiness,
  shankusthapana: mBhoomi,
  'ganapati-homam': (c) => homam(c, 'modak'),
  'sudarshana-homam': mSudarshana,
  'durga-navaratri': mNavaratri,
  swayampakam: mSwayampakam,
  samvatsarikam: mTarpanam(true),
  'pitru-tarpanam': mTarpanam(false),
  'pinda-pradanam': mPinda,
  'nootana-vastra-alankaram': mVastram,
  'linga-aaradhana': (c) => linga(c, 'aradhana'),
  'vastu-shanti': mHouse,
};

/** [pattern, motif] — tried in order against the slug, then against the deity text. */
const POOJA_SLUG_RULES: [RegExp, Motif][] = [
  [/sudarshan/, mSudarshana],
  [/navaratri|navratri/, mNavaratri],
  [/homa|havan|yag(n|ya)/, (c) => homam(c, 'sruva')],
  [/griha|gruha|vastu|house/, mHouse],
  [/bhoomi|bhumi|shanku/, mBhoomi],
  [/vivah|wedding|marriage/, mVivaham],
  [/kalyan/, (c) => mandap(c, 'lotus')],
  [/nischit|engage/, mEngagement],
  [/tarpan|shraddh|sraddh|pitru|masik|samvatsar|tithi/, mTarpanam(true)],
  [/pinda/, mPinda],
  [/swayampak/, mSwayampakam],
  [/namakaran|naming|cradle|barasala/, mCradle],
  [/annapras/, mAnnaprasana],
  [/upanayan|janeu|odugu|thread/, mUpanayanam],
  [/akshar|vidya|saraswat/, mVeena],
  [/navagraha|graha/, mNavagraha],
  [/nakshatra|janma/, mNakshatra],
  [/business|shop|office|vyapar|inaugur/, mBusiness],
  [/satyanarayan/, mSatyanarayana],
  [/rudrabhishek|rudra/, (c) => linga(c, 'abhi')],
  [/abhishek/, mAbhishekam],
  [/vastra/, mVastram],
  [/guru/, mGuru],
  [/punyaha/, mVratham(true)],
];
const POOJA_DEITY_RULES: [RegExp, Motif][] = [
  [/ganesh|ganapat|vinayak|vighn/, mGanesha],
  [/hanuman|anjaneya|maruti/, mHanuman],
  [/sudarshan/, mSudarshana],
  [/varalakshmi/, mVaralakshmi],
  [/lakshmi|kubera/, mLakshmi],
  [/saraswat|gayatri/, mVeena],
  [/shiva|siva|rudra|linga|mahesh|parames|kedar|eswara|eshwara/, (c) => linga(c, 'rudra')],
  [/durga|chandi|devi|amma|gowri|gauri|parvat|kali|mother/, mDevi],
  [/subrahmany|subramany|murugan|kartikey|skanda/, mVel],
  [/vishnu|narayan|venkates|srinivas|balaji|rama|krishna|narasimh|govind/, mVishnu],
  [/graha|surya|shani/, mNavagraha],
  [/nakshatra/, mNakshatra],
  [/pitru|ancestor/, mTarpanam(true)],
  [/guru|vyasa/, mGuru],
];
const POOJA_CATEGORY_FALLBACK: Record<string, Motif> = {
  'poojas-vrathams': mVratham(false),
  ceremonies: mDiya,
  'homams-special': (c) => homam(c, 'sruva'),
  'traditional-rituals': mDiya,
};

function poojaMotif(pooja: PoojaArtInput): Motif {
  const slug = (pooja.slug || '').toLowerCase();
  if (POOJA_BY_SLUG[slug]) return POOJA_BY_SLUG[slug];
  for (const [re, m] of POOJA_SLUG_RULES) if (re.test(slug)) return m;
  const deity = (pooja.deity || '').toLowerCase();
  for (const [re, m] of POOJA_DEITY_RULES) if (re.test(deity)) return m;
  return POOJA_CATEGORY_FALLBACK[pooja.categorySlug ?? ''] ?? mDiya;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// Pooja frame — 400 × 300
// ─────────────────────────────────────────────────────────────────────────────────────────

interface Palette {
  bg: [string, string];
  halo: string;
  ring: string;
  accent: string;
}
const POOJA_PALETTES: Record<string, Palette> = {
  'poojas-vrathams': { bg: ['#FFF8E7', '#FAD394'], halo: '#FFFDF5', ring: colors.marigold, accent: colors.saffron },
  ceremonies: { bg: ['#FFF4EE', '#F5BC9E'], halo: '#FFFBF7', ring: colors.saffronDark, accent: colors.vermilion },
  'homams-special': { bg: ['#FFEFD6', '#F39A55'], halo: '#FFF8E1', ring: colors.vermilion, accent: colors.saffronDark },
  'traditional-rituals': { bg: ['#F8F3EA', '#D6C2A0'], halo: '#FFFCF5', ring: colors.sandalwoodSoft, accent: colors.sandalwoodSoft },
};
const DEFAULT_PALETTE: Palette = { bg: [colors.parchment, colors.sandDeep], halo: '#FFFDF5', ring: colors.gold, accent: colors.saffron };

let bottomPetals = 'M-10 300';
for (let x = -10; x < 400; x += 30) bottomPetals += 'q4 -14 15 -21q11 7 15 21';
bottomPetals += 'Z';
/** quarter-circle arcs of radius r in the four corners of a w×h canvas, as one path */
const cornerArcs = (w: number, h: number, r: number): string =>
  `M${r} 0A${r} ${r} 0 0 1 0 ${r}M${w - r} 0A${r} ${r} 0 0 0 ${w} ${r}M0 ${h - r}A${r} ${r} 0 0 1 ${r} ${h}M${w} ${h - r}A${r} ${r} 0 0 0 ${w - r} ${h}`;
/** filled quarter discs of radius r in the four corners, as one path */
const cornerDiscs = (w: number, h: number, r: number): string =>
  `M0 0H${r}A${r} ${r} 0 0 1 0 ${r}ZM${w} 0V${r}A${r} ${r} 0 0 1 ${w - r} 0ZM0 ${h}V${h - r}A${r} ${r} 0 0 1 ${r} ${h}ZM${w} ${h}H${w - r}A${r} ${r} 0 0 1 ${w} ${h - r}Z`;

const SPARKLE_SPOTS: [number, number][] = [
  [44, 66],
  [356, 60],
  [50, 214],
  [352, 222],
  [86, 28],
  [316, 26],
  [28, 140],
  [374, 136],
];

function idFor(prefix: string, slug: string): string {
  return prefix + hash(slug).toString(36);
}

/** Complete standalone SVG string, viewBox "0 0 400 300" (4:3), no width/height attrs (scales to container). */
export function poojaArtworkSvg(pooja: PoojaArtInput): string {
  const slug = pooja.slug || 'pooja';
  const id = idFor('p', slug);
  const c = makeCtx(id, hash(slug));
  const pal = POOJA_PALETTES[pooja.categorySlug ?? ''] ?? DEFAULT_PALETTE;
  const motif = poojaMotif(pooja)(c);

  const corners =
    st(cornerArcs(400, 300, 44), pal.accent, 3, ' stroke-dasharray="0.1 8" stroke-opacity=".45"') +
    st(cornerArcs(400, 300, 30), pal.accent, 1.2, ' stroke-opacity=".3"') +
    p(cornerDiscs(400, 300, 14), pal.accent, op(0.18));
  const spots = SPARKLE_SPOTS.slice();
  let sparkles = '';
  for (let i = 0; i < 3; i++) {
    const [x, y] = spots.splice(Math.floor(c.rnd() * spots.length), 1)[0];
    sparkles += sparkle(x, y, 0.8 + c.rnd() * 0.5, colors.gold, 0.75);
  }

  const body =
    rc(0, 0, 400, 300, 0, `url(#${id}bg)`) +
    ci(200, 146, 140, `url(#${id}hl)`) +
    ci(200, 145, 124, 'none', dots(pal.ring, 5, 12, 0.22)) +
    ci(200, 145, 114, 'none', dots(pal.ring, 2.5, 7.5, 0.75)) +
    corners +
    p(bottomPetals, pal.accent, op(0.16)) +
    sparkles +
    el(200, 243, 84, 7, colors.sandalwood, op(0.1)) +
    g('translate(200 150)', motif);

  const defs =
    `<linearGradient id="${id}bg" x1="0" y1="0" x2=".35" y2="1">${stop(0, pal.bg[0])}${stop(1, pal.bg[1])}</linearGradient>` +
    `<radialGradient id="${id}hl" cx="50%" cy="50%" r="50%">${stop(0, pal.halo, 0.95)}${stop(0.6, pal.halo, 0.55)}${stop(1, pal.halo, 0)}</radialGradient>` +
    c.defs();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><defs>${defs}</defs>${body}</svg>`;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// Samagri shapes — drawn around (0, 0) inside roughly [-70, 70]²; ground at y ≈ 58
// ─────────────────────────────────────────────────────────────────────────────────────────

type Tex = 'grain' | 'dot' | 'crystal' | 'puff' | 'flake' | 'chip' | 'pod' | 'smooth';
type BowlKind = 'brass' | 'silver' | 'clay' | 'copper';
const BOWL_BACK: Record<BowlKind, string> = { brass: '#B45309', silver: '#A8A29E', clay: '#7C2D12', copper: '#7C2D12' };

function heapPoints(c: Ctx, k = 1): [number, number][] {
  const rows: [number, number][] = [
    [-24, 9],
    [-16, 18],
    [-8, 26],
    [0, 33],
    [7, 38],
  ];
  const out: [number, number][] = [];
  for (const [y, hw] of rows) {
    const cnt = Math.max(1, Math.round((hw * 2 * k) / 9));
    for (let i = 0; i < cnt; i++) out.push([-hw + ((i + 0.5) * 2 * hw) / cnt + (c.rnd() - 0.5) * 4, y + (c.rnd() - 0.5) * 4]);
  }
  return out;
}

function texture(c: Ctx, t: Tex, col: string, col2?: string): string {
  if (t === 'smooth') return st('M-24 -16Q-10 -26 8 -24', '#FFFFFF', 3, ' stroke-opacity=".45"');
  const pts = heapPoints(c, t === 'dot' ? 1.6 : t === 'puff' || t === 'chip' ? 0.9 : 1.2);
  let a = '';
  let b = '';
  pts.forEach(([x, y], i) => {
    const ang = c.rnd() * Math.PI;
    const second = col2 && i % 3 === 1;
    let seg = '';
    if (t === 'grain' || t === 'flake' || t === 'chip' || t === 'pod') {
      const len = t === 'grain' ? 2.6 : t === 'pod' ? 4 : 3;
      seg = `M${n(x)} ${n(y)}l${n(Math.cos(ang) * len)} ${n(Math.sin(ang) * len)}`;
    } else if (t === 'dot') seg = `M${n(x)} ${n(y)}l.1 0`;
    else if (t === 'crystal') seg = `M${n(x)} ${n(y - 2.4)}l2.4 2.4l-2.4 2.4l-2.4 -2.4Z`;
    else if (t === 'puff') seg = `M${n(x)} ${n(y)}l.1 0`;
    if (second) b += seg;
    else a += seg;
  });
  const w = t === 'grain' ? 2.6 : t === 'flake' ? 4 : t === 'chip' ? 3.4 : t === 'pod' ? 4.4 : t === 'dot' ? 2.8 : t === 'puff' ? 6.5 : 0;
  const draw = (d: string, colr: string) =>
    !d ? '' : t === 'crystal' ? p(d, colr, ` stroke="#FFFFFF" stroke-width=".6" stroke-opacity=".7"`) : st(d, colr, w);
  return (t === 'puff' ? st(a + b, '#E7D7B5', 7.6) : '') + draw(a, col) + draw(b, col2 ?? col);
}

/** bowl with a heaped substance */
function heapBowl(c: Ctx, heap: string, tex: Tex, texCol: string, texCol2?: string, bowl: BowlKind = 'brass'): string {
  const metal = c.u(bowl === 'clay' ? 'clay' : bowl);
  const front = 'M-52 8Q0 22 52 8C50 36 30 52 0 52C-30 52 -50 36 -52 8Z';
  return (
    el(0, 8, 52, 10, BOWL_BACK[bowl]) +
    sh(c, 'M-46 10C-38 -20 -16 -32 0 -32C16 -32 38 -20 46 10Z', heap) +
    texture(c, tex, texCol, texCol2) +
    p(front, metal) +
    p(front, c.u('shade')) +
    st('M-52 8Q0 22 52 8', bowl === 'clay' ? '#F4A672' : '#FEF3C7', 2)
  );
}

/** bowl filled level with a liquid / paste */
function flatBowl(c: Ctx, fill: string, bowl: BowlKind = 'brass', s = 1): string {
  const metal = c.u(bowl === 'clay' ? 'clay' : bowl);
  return g(
    tr(0, 0, s),
    el(0, 8, 52, 12, BOWL_BACK[bowl]) +
      el(0, 9, 46, 9, fill) +
      st('M-30 6Q-14 2 4 4', '#FFFFFF', 2.4, ' stroke-opacity=".5"') +
      p('M-52 8Q0 26 52 8C50 36 30 52 0 52C-30 52 -50 36 -52 8Z', metal) +
      p('M-52 8Q0 26 52 8C50 36 30 52 0 52C-30 52 -50 36 -52 8Z', c.u('shade')),
  );
}

/** wide plate (thali) seen in perspective; (0, y) centre */
const plate = (c: Ctx, y: number, rx = 64, metal: GradKey = 'brass'): string =>
  el(0, y + 4, rx, rx * 0.22, BOWL_BACK.brass) + el(0, y, rx, rx * 0.22, c.u(metal)) + el(0, y - 1, rx * 0.86, rx * 0.15, '#FEF3C7', op(0.55));

const smoke = (x: number, y: number): string =>
  st(`M${x} ${y}C${x - 8} ${y - 10} ${x + 8} ${y - 18} ${x} ${y - 28}C${x - 8} ${y - 38} ${x + 6} ${y - 46} ${x} ${y - 54}`, '#A8A29E', 2.2, ' stroke-opacity=".6"');

type BottleKind = 'bottle' | 'jar' | 'honey' | 'ittar' | 'rose' | 'glass';
function bottle(c: Ctx, liquid: string, kind: BottleKind, cap: string = colors.goldDeep): string {
  const glass = (d: string) => p(d, '#FFFFFF', op(0.45)) + p(d, 'none', ` stroke="#A8A29E" stroke-width="1.6"`);
  if (kind === 'bottle') {
    const body = 'M-22 -20C-22 -30 -12 -34 -10 -42V-56H10V-42C12 -34 22 -30 22 -20V48C22 54 18 58 12 58H-12C-18 58 -22 54 -22 48Z';
    return (
      glass(body) +
      sh(c, 'M-22 -6H22V48C22 54 18 58 12 58H-12C-18 58 -22 54 -22 48Z', liquid) +
      rc(-22, 12, 44, 22, 0, '#FFF7E6') +
      st('M-22 15H22M-22 31H22', colors.saffron, 1.4) +
      ci(0, 23, 4, colors.saffron) +
      shRc(c, -12, -68, 24, 13, 3, cap)
    );
  }
  if (kind === 'jar' || kind === 'honey') {
    const body = 'M-34 -24H34V44C34 52 28 58 20 58H-20C-28 58 -34 52 -34 44Z';
    let s = glass(body) + sh(c, 'M-34 -12H34V44C34 52 28 58 20 58H-20C-28 58 -34 52 -34 44Z', liquid);
    s += rc(-34, 12, 68, 24, 0, '#FFF7E6') + st('M-34 15H34M-34 33H34', colors.saffron, 1.4) + ci(0, 24, 5, colors.saffron);
    if (kind === 'honey')
      s +=
        g(tr(18, -30, 1, 28), rc(-3, -46, 6, 48, 3, c.u('wood')) + st('M-7 -8H7M-7 -2H7M-6 4H6', '#9A5B2E', 3.4)) +
        p('M-34 -24H34V-14C30 -8 24 -8 22 -14C20 -6 12 -6 10 -14C6 -4 -2 -6 -4 -14C-8 -6 -16 -6 -18 -14C-22 -8 -30 -8 -34 -14Z', liquid);
    else s += shRc(c, -38, -36, 76, 14, 4, cap);
    return s;
  }
  if (kind === 'ittar')
    return (
      glass('M-8 -10V-22H8V-10C22 -6 30 6 30 22C30 42 16 56 0 56C-16 56 -30 42 -30 22C-30 6 -22 -6 -8 -10Z') +
      p('M-28 26C-26 44 -14 54 0 54C14 54 26 44 28 26Z', liquid, op(0.85)) +
      st('M-24 14Q0 22 24 14', colors.gold, 2) +
      rc(-11, -26, 22, 6, 2, c.u('gold')) +
      p('M0 -64L12 -42L0 -26L-12 -42Z', c.u('gold')) +
      st('M0 -60V-30', '#FEF3C7', 1.2)
    );
  if (kind === 'rose')
    return (
      sh(c, 'M-4 -60C-6 -50 -6 -30 -8 -20C-28 -14 -34 6 -26 22C-20 32 -10 36 -16 46H16C10 36 20 32 26 22C34 6 28 -14 8 -20C6 -30 6 -50 4 -60Z', '#E7E5E4') +
      p('M-4 -60C-6 -50 -6 -30 -8 -20C-28 -14 -34 6 -26 22C-20 32 -10 36 -16 46H16C10 36 20 32 26 22C34 6 28 -14 8 -20C6 -30 6 -50 4 -60Z', c.u('silver'), op(0.6)) +
      el(0, -62, 7, 4, '#A8A29E') +
      rc(-24, 46, 48, 8, 3, c.u('silver')) +
      st('M-22 4Q0 14 22 4', '#A8A29E', 1.6) +
      st('M-8 -70l-6 -8M0 -72v-9M8 -70l6 -8', '#7DD3FC', 2, ' stroke-dasharray="0.1 4"') +
      el(-48, 50, 9, 5, '#F472B6', ' transform="rotate(-20 -48 50)"') +
      el(44, 48, 8, 5, '#EC4899', ' transform="rotate(30 44 48)"') +
      el(-34, 56, 6, 4, '#F9A8D4')
    );
  // glass tumbler
  return (
    glass('M-26 -36H26L20 56H-20Z') +
    p('M-24 -14H24L20 56H-20Z', liquid, op(0.9)) +
    p('M-24 -14H24L20 56H-20Z', c.u('shade')) +
    st('M-16 -8L-13 48', '#FFFFFF', 2.4, ' stroke-opacity=".6"') +
    g(tr(30, -30, 1, 20), rc(-5, -40, 10, 70, 3, '#4D7C0F') + st('M-5 -16H5M-5 8H5', '#365314', 2))
  );
}

/** folded cloth stack: list of [colour, border] bottom→top */
function cloth(c: Ctx, layers: [string, string?][]): string {
  // single cloths are drawn as three folds of the same fabric
  const ls = layers.length === 1 ? [layers[0], layers[0], layers[0]] : layers;
  const h = ls.length > 4 ? 8 : 13;
  let s = '';
  ls.forEach(([col, border], i) => {
    const y = 46 - (i + 1) * h;
    const x0 = -54 + i * 1.2;
    const x1 = 48 - i * 1.2;
    const front = `M${n(x0)} ${y}H${n(x1)}Q${n(x1 + 5)} ${n(y + h / 2)} ${n(x1)} ${y + h}H${n(x0)}Q${n(x0 - 5)} ${n(y + h / 2)} ${n(x0)} ${y}Z`;
    s += p(front, col) + p(front, c.u('shade'));
    if (border) s += st(`M${n(x0 + 2)} ${n(y + h - 3)}H${n(x1 - 1)}`, border, h > 8 ? 2.4 : 1.6);
    s += st(`M${n(x0 + 2)} ${y + h}H${n(x1 - 2)}`, '#000000', 0.8, ' stroke-opacity=".25"');
  });
  const [tc, tb] = ls[ls.length - 1];
  const yt = 46 - ls.length * h;
  const x0 = -54 + (ls.length - 1) * 1.2;
  const x1 = 48 - (ls.length - 1) * 1.2;
  const top = `M${n(x0)} ${yt}L${n(x0 + 9)} ${yt - 11}H${n(x1 + 7)}L${n(x1)} ${yt}Z`;
  s += p(top, tc) + p(top, '#FFFFFF', op(0.3));
  if (tb) s += st(`M${n(x0 + 3)} ${yt - 3}H${n(x1 + 1)}`, tb, 1.8);
  return s;
}

function sticks(c: Ctx, cols: string[], tie = '#DC2626'): string {
  let s = '';
  cols.forEach((col, i) => {
    const y = -18 + i * (40 / Math.max(1, cols.length - 1));
    s += st(`M-58 ${n(y + 10)}L58 ${n(y - 22)}`, col, 7) + ci(58, y - 22, 3, '#E7C9A0');
  });
  return g('translate(0 14)', s + g(tr(-22, 0, 1, -15), rc(-4, -28, 8, 56, 2, tie)) + g(tr(24, -10, 1, -15), rc(-4, -28, 8, 56, 2, tie)));
}

function threadLoop(c: Ctx, strokes: [string, number, string?][], knots?: string): string {
  let s = '';
  for (const [col, w, dash] of strokes) s += el(0, 4, 50, 38, 'none', ` stroke="${col}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ''}`);
  if (knots) for (let i = 0; i < 9; i++) {
    const a = (i * 40 * Math.PI) / 180;
    s += ci(50 * Math.cos(a), 4 + 38 * Math.sin(a), 4.2, knots) + ci(50 * Math.cos(a), 4 + 38 * Math.sin(a), 1.6, '#FDE68A');
  }
  return s;
}

/** gilded photo frame with an emblem inside */
const photoFrame = (c: Ctx, inner: string): string =>
  rc(-50, -64, 100, 122, 6, c.u('gold')) +
  rc(-42, -56, 84, 106, 3, '#991B1B') +
  rc(-37, -51, 74, 96, 2, '#FFF7E6') +
  ci(0, -6, 34, '#FDE68A', op(0.7)) +
  inner +
  rc(-50, -64, 100, 122, 6, 'none', dots('#FEF3C7', 2.4, 8, 0.8)) +
  st('M-50 -50Q0 -14 50 -50', '#F59E0B', 6, ' stroke-dasharray="0.1 6"');

function yantra(c: Ctx, kind: 'devi' | 'vastu' | 'chakra'): string {
  const ln = (d: string) => st(d, '#7C2D12', 1.6, ' stroke-opacity=".85"');
  let s = rc(-58, -58, 116, 116, 6, c.u('copper')) + rc(-58, -58, 116, 116, 6, c.u('shade'));
  s += ln('M-48 -48H-12V-40H12V-48H48V-12H40V12H48V48H12V40H-12V48H-48V12H-40V-12H-48Z');
  if (kind === 'vastu') {
    let grid = '';
    for (let i = 1; i < 8; i++) grid += `M${-36 + i * 9} -36V36M-36 ${-36 + i * 9}H36`;
    s += rc(-36, -36, 72, 72, 0, 'none', ` stroke="#7C2D12" stroke-width="1.6"`) + st(grid, '#7C2D12', 0.8, ' stroke-opacity=".6"');
    s += rc(-9, -9, 18, 18, 0, '#FCD34D', op(0.8)) + ci(0, 0, 3, '#B91C1C');
  } else if (kind === 'devi') {
    s += ci(0, 0, 36, 'none', ` stroke="#7C2D12" stroke-width="1.6"`) + ci(0, 0, 30, 'none', ` stroke="#7C2D12" stroke-width="1"`);
    s += ln('M0 -28L24 14H-24ZM0 28L-24 -14H24ZM0 -18L15 8H-15ZM0 18L-15 -8H15Z') + ci(0, 0, 3.2, '#B91C1C');
  } else s += chakra(c, 0, 0, 24, 12);
  return s;
}

const book = (c: Ctx, cover: string, emblem: 'lotus' | 'trishul' | 'linga' = 'lotus'): string => {
  let s = p('M30 -52L40 -46V58L30 52Z', '#F2E2B8') + st('M33 -44V52M36 -42V54', '#D6B58A', 0.8);
  s += shRc(c, -40, -56, 72, 108, 4, cover) + rc(-40, -56, 9, 108, 3, '#000000', op(0.2));
  s += rc(-26, -46, 50, 88, 3, 'none', ` stroke="${colors.gold}" stroke-width="1.6"`);
  if (emblem === 'lotus') s += lotus(c, 0, 6, 0.38);
  if (emblem === 'trishul') s += trishul(c, 0, 0, 0.34);
  if (emblem === 'linga') s += g(tr(0, -6, 0.42), p('M-25 40V-30C-25 -64 25 -64 25 -30V40Z', '#292524') + st('M-20 -24Q0 -19 20 -24M-20 -15Q0 -10 20 -15M-20 -6Q0 -1 20 -6', '#F5F5F4', 3.4) + el(0, 44, 56, 12, '#44403C'));
  return s + st('M-14 34H14', colors.gold, 1.6, ' stroke-dasharray="0.1 4"');
};

const coconut = (c: Ctx, x: number, y: number, s: number): string =>
  g(
    tr(x, y, s),
    sh(c, 'M0 -58C18 -50 32 -34 32 -14C32 4 18 14 0 14C-18 14 -32 4 -32 -14C-32 -34 -18 -50 0 -58Z', '#9A5B2E') +
      st('M0 -57l-7 -11M0 -57l6 -12M0 -57l-1 -14', '#7C4A21', 2) +
      st('M-20 -34Q-4 -26 -6 0M14 -38Q4 -20 10 6M-26 -14Q0 -8 26 -16', '#7C4A21', 1, ' stroke-opacity=".45"'),
  );

const fruit = (c: Ctx, x: number, y: number, r: number, col: string, kind: 'apple' | 'round' | 'lemon' | 'mango' = 'round'): string => {
  let s = kind === 'lemon' ? shEl(c, x, y, r * 1.2, r * 0.9, col) : kind === 'mango' ? g(tr(x, y, 1, -20), shEl(c, 0, 0, r * 0.8, r * 1.1, col)) : shCi(c, x, y, r, col);
  if (kind === 'apple') s += st(`M${n(x)} ${n(y - r * 0.8)}l2 -6`, '#713F12', 2) + leaf(x + 2, y - r * 0.9, 9, 3.4, 50, '#4D7C0F', false);
  if (kind === 'round') s += ci(x, y - r * 0.82, 1.8, '#4D7C0F');
  return s;
};

const laddu = (c: Ctx, x: number, y: number, r: number): string =>
  shCi(c, x, y, r, '#F59E0B') + st(`M${n(x - r * 0.5)} ${n(y - r * 0.2)}l.1 0M${n(x + r * 0.3)} ${n(y - r * 0.5)}l.1 0M${n(x + r * 0.2)} ${n(y + r * 0.3)}l.1 0M${n(x - r * 0.2)} ${n(y + r * 0.5)}l.1 0`, '#B45309', 2.2);

const bell = (c: Ctx): string =>
  rc(-5, -66, 10, 30, 3, c.u('brass')) +
  sh(c, 'M0 -66C6 -72 10 -76 8 -84C6 -90 -6 -90 -8 -84C-10 -76 -6 -72 0 -66Z', colors.gold) +
  el(0, -36, 14, 5, colors.goldDeep) +
  sh(c, 'M-12 -36C-14 -10 -24 18 -38 34H38C24 18 14 -10 12 -36Z', colors.gold) +
  el(0, 34, 38, 7, colors.goldDeep) +
  ci(0, 44, 7, c.u('brass')) +
  st('M-30 24Q0 32 30 24', '#FEF3C7', 1.6, ' stroke-opacity=".6"');

const smallBowls = (c: Ctx, cols: string[]): string =>
  plate(c, 40, 66) +
  cols
    .map((col, i) => {
      const x = -36 + i * (72 / Math.max(1, cols.length - 1));
      const y = 24 + (i % 2) * 6;
      return g(tr(x, y, 0.36), el(0, 8, 52, 12, BOWL_BACK.brass) + sh(c, 'M-44 10C-36 -14 -16 -24 0 -24C16 -24 36 -14 44 10Z', col) + p('M-52 8Q0 26 52 8C50 36 30 52 0 52C-30 52 -50 36 -52 8Z', c.u('brass')));
    })
    .join('');

const sprout = (x: number, y: number): string => st(`M${x} ${y}V${y - 14}`, '#4D7C0F', 2) + leaf(x, y - 12, 12, 4.4, -50, '#65A30D', false) + leaf(x, y - 12, 12, 4.4, 50, '#4D7C0F', false);

const smallPot = (c: Ctx, top: string, metal: GradKey = 'clay'): string =>
  g('translate(0 6)', el(0, -40, 34, 8, '#7C2D12') + el(0, -40, 28, 6, top) + sh(c, 'M-34 -40Q0 -30 34 -40C46 -20 44 14 26 34H-26C-44 14 -46 -20 -34 -40Z', c.u(metal)) + st('M-34 -40Q0 -30 34 -40', '#F4A672', 2));

/** the motif library for samagri — every function draws around (0, 0) */
const S_: Record<string, Motif> = {
  // powders & pastes
  haldi: (c) => heapBowl(c, '#EAB308', 'smooth', '') + g(tr(48, 48, 1, -20), sh(c, 'M-12 -4C-14 -8 -8 -12 -2 -10C4 -14 12 -10 12 -4C12 2 4 4 -2 2C-8 4 -12 0 -12 -4Z', '#CA8A04')),
  kumkum: (c) => heapBowl(c, '#C81E1E', 'smooth', ''),
  sindoor: (c) => heapBowl(c, '#F0531C', 'smooth', '', undefined, 'silver'),
  chandan: (c) => g(tr(0, -4), flatBowl(c, '#E8C9A0', 'silver')) + g(tr(26, 50, 1, -14), shRc(c, -40, -7, 80, 14, 4, '#C8955A') + el(-40, 0, 4, 7, '#E7C9A0')),
  vibhuti: (c) => heapBowl(c, '#E7E5E4', 'smooth', '', undefined, 'silver') + st('M-20 -8Q0 -4 20 -8M-22 0Q0 4 22 0', '#A8A29E', 1.6),
  abirGulal: (c) => g(tr(-28, 0, 0.62), heapBowl(c, '#EC4899', 'smooth', '')) + g(tr(28, 12, 0.62), heapBowl(c, '#C026D3', 'smooth', '')),
  akshat: (c) => heapBowl(c, '#FDE68A', 'grain', '#F59E0B', '#DC2626'),
  talambralu: (c) => heapBowl(c, '#FACC15', 'grain', '#EAB308', '#DC2626', 'silver'),
  rice: (c) => heapBowl(c, '#F7F3EA', 'grain', '#FFFFFF', '#E7DCC8'),
  wheat: (c) => heapBowl(c, '#E0B062', 'grain', '#B7791F', '#F5D08A') + g(tr(-50, 30, 1, -24), st('M0 0V-60', '#CA8A04', 2) + st('M0 -20l-5 -6M0 -30l-5 -6M0 -40l-5 -6M0 -50l-5 -6M0 -20l5 -6M0 -30l5 -6M0 -40l5 -6M0 -50l5 -6', '#D9A441', 4)),
  blackTil: (c) => heapBowl(c, '#44403C', 'dot', '#1C1917', '#A8A29E'),
  jau: (c) => heapBowl(c, '#E8CF94', 'grain', '#C9A55E', '#F5E3B5'),
  poha: (c) => heapBowl(c, '#F7EBD0', 'flake', '#E2CFA3', '#FFFFFF'),
  laja: (c) => heapBowl(c, '#FFF8EB', 'puff', '#FFFFFF'),
  riceFlour: (c) => heapBowl(c, '#FAFAF9', 'smooth', '', undefined, 'silver'),
  dal: (c) => heapBowl(c, '#F2C94C', 'dot', '#E0A800', '#FDE68A'),
  sooji: (c) => heapBowl(c, '#F5DFA8', 'dot', '#E6C77E', '#FFF3D0'),
  sugar: (c) => heapBowl(c, '#FFFFFF', 'crystal', '#E7E5E4', '#F5F5F4', 'silver'),
  salt: (c) => heapBowl(c, '#FAFAF9', 'crystal', '#E7E5E4', '#D6D3D1', 'clay'),
  mishri: (c) => heapBowl(c, '#FDFBF5', 'crystal', '#F5E9C8', '#FFFFFF'),
  cardamom: (c) => heapBowl(c, '#86A855', 'pod', '#6B8E3D', '#A3C26E'),
  havanSamagri: (c) => heapBowl(c, '#8B5A2B', 'chip', '#5C3A1A', '#C08443', 'copper'),
  guggul: (c) => heapBowl(c, '#B7791F', 'puff', '#92400E', undefined, 'clay').replace(/#E7D7B5/, '#7C2D12') + smoke(-6, -30) + smoke(14, -26),
  spices: (c) => plate(c, 40, 66) + g(tr(-30, 26, 0.4), sh(c, 'M-46 10C-38 -20 -16 -32 0 -32C16 -32 38 -20 46 10Z', '#B91C1C')) + g(tr(0, 18, 0.4), sh(c, 'M-46 10C-38 -20 -16 -32 0 -32C16 -32 38 -20 46 10Z', '#EAB308')) + g(tr(30, 26, 0.4), sh(c, 'M-46 10C-38 -20 -16 -32 0 -32C16 -32 38 -20 46 10Z', '#57534E')) + g(tr(-6, 40, 0.4), sh(c, 'M-46 10C-38 -20 -16 -32 0 -32C16 -32 38 -20 46 10Z', '#65A30D')) + g(tr(36, -18, 1, 30), p('M0 -26C6 -20 6 8 0 18C-6 8 -6 -20 0 -26Z', '#DC2626') + st('M0 -26V-34', '#4D7C0F', 2.4)),
  navadhanya: (c) => {
    const cols = ['#E0B062', '#FFFFFF', '#CA8A04', '#65A30D', '#D9A441', '#F5E3B5', '#1C1917', '#57534E', '#9A3412'];
    let s = plate(c, 26, 70);
    cols.forEach((col, i) => {
      const x = (i % 3 - 1) * 34;
      const y = 4 + Math.floor(i / 3) * 14 + (i % 3 === 1 ? -2 : 0);
      s += el(x, y, 14, 6, col, ` stroke="#A16207" stroke-width=".6"`) + el(x - 3, y - 2, 5, 2, '#FFFFFF', op(0.35));
    });
    return s;
  },
  // fruits, sweets, prasad
  coconut: (c) => coconut(c, 0, 40, 1.2),
  dryCoconut: (c) =>
    g(tr(-22, 20), el(0, 0, 30, 30, '#7C4A21') + el(0, -2, 25, 25, '#FFFBF2') + el(0, -2, 25, 25, c.u('shade'))) +
    g(tr(26, 34, 1, 20), sh(c, 'M-30 0A30 30 0 0 0 30 0Z', '#8B5A2B') + el(0, 0, 30, 8, '#FFFBF2')),
  fruits: (c) =>
    plate(c, 44, 68) +
    fruit(c, -30, 20, 18, '#DC2626', 'apple') +
    fruit(c, 30, 20, 17, '#F97316') +
    banana(0, 30, 1.1, -10) +
    fruit(c, -6, 0, 15, '#B91C1C') +
    st('M24 -8l.1 0M30 -4l.1 0M18 -2l.1 0M26 2l.1 0M20 6l.1 0', '#7E22CE', 9),
  bananas: (c) => banana(0, 10, 1.7, -14) + banana(4, 22, 1.7, -6) + banana(8, 34, 1.6, 2) + st('M-56 -2C-60 -8 -58 -16 -52 -18', '#4D7C0F', 6),
  lemons: (c) => leaf(-30, 0, 30, 10, -60, '#4D7C0F') + fruit(c, -24, 30, 20, '#FACC15', 'lemon') + fruit(c, 22, 34, 19, '#EAB308', 'lemon') + fruit(c, 0, 10, 18, '#FDE047', 'lemon'),
  panchmeva: (c) => {
    let s = flatBowl(c, '#F5D08A');
    const items: [number, number, string][] = [
      [-26, 4, '#E9C27A'],
      [-10, 0, '#B45309'],
      [8, 4, '#FFF8EE'],
      [24, 0, '#7C2D12'],
      [-18, 10, '#B45309'],
      [14, 10, '#E9C27A'],
      [0, 8, '#4A1D96'],
    ];
    for (const [x, y, col] of items) s += el(x, y - 4, 7, 4.5, col, ` stroke="#000000" stroke-opacity=".14" stroke-width=".6" transform="rotate(${(x * 7) % 50} ${x} ${y - 4})"`);
    return s;
  },
  jaggery: (c) => g(tr(-20, 32), sh(c, 'M-28 0C-28 -14 -14 -20 0 -20C14 -20 28 -14 28 0C28 12 14 18 0 18C-14 18 -28 12 -28 0Z', '#B7791F') + el(0, -6, 22, 9, '#D99A3A')) + g(tr(26, 14), sh(c, 'M-24 0C-24 -12 -12 -18 0 -18C12 -18 24 -12 24 0C24 10 12 16 0 16C-12 16 -24 10 -24 0Z', '#A86A1A') + el(0, -6, 18, 7, '#C98A3C')),
  sweets: (c) => plate(c, 46, 66) + laddu(c, -28, 30, 15) + laddu(c, 2, 32, 15) + laddu(c, 32, 30, 15) + laddu(c, -14, 8, 15) + laddu(c, 16, 8, 15) + laddu(c, 0, -14, 15),
  modak: (c) => plate(c, 44, 66) + modak(c, 0, 0, 0.9) + modak(c, -24, 36, 0.9) + modak(c, 24, 36, 0.9),
  sugarcane: (c) => g(tr(0, 20, 1, -30), shRc(c, -66, -7, 132, 14, 5, '#7E3B8A') + st('M-40 -7V7M-10 -7V7M20 -7V7M50 -7V7', '#4A1D52', 2)) + g(tr(4, 30, 1, 18), shRc(c, -56, -7, 112, 14, 5, '#5B8C2A') + st('M-30 -7V7M0 -7V7M30 -7V7', '#365314', 2)),
  tenderCoconut: (c) => g(tr(0, 26), sh(c, 'M0 -48C24 -46 40 -24 40 0C40 22 22 34 0 34C-22 34 -40 22 -40 0C-40 -24 -24 -46 0 -48Z', '#65A30D') + el(0, -42, 16, 6, '#F5F5DC') + st('M6 -44L22 -88', '#F43F5E', 5) + st('M22 -88l8 -4', '#F43F5E', 5)),
  // liquids
  milk: (c) => lota(c, 0, 56, 1.2, 'brass', 0, '#FFFFFF') + p('M0 -60C6 -52 8 -46 8 -42C8 -36 -8 -36 -8 -42C-8 -46 -6 -52 0 -60Z', '#FFFFFF', ` stroke="#BAE6FD" stroke-width="1.4"`),
  curd: (c) => g(tr(0, 4), flatBowl(c, '#FFFDF7', 'clay')) + st('M-10 4q6 -6 12 0', '#E7E5E4', 2),
  honey: (c) => bottle(c, '#D97706', 'honey'),
  ghee: (c) => bottle(c, '#FACC15', 'jar'),
  oil: (c) => bottle(c, '#D97706', 'bottle', colors.saffronDark),
  cookingOil: (c) => bottle(c, '#FDE047', 'bottle', '#15803D'),
  ittar: (c) => bottle(c, '#F59E0B', 'ittar'),
  roseWater: (c) => bottle(c, '', 'rose'),
  sugarcaneJuice: (c) => bottle(c, '#BEF264', 'glass'),
  gangajal: (c) =>
    lota(c, 0, 56, 1.15, 'copper', 0, '#38BDF8') +
    p('M0 -82C8 -70 12 -62 12 -56C12 -48 -12 -48 -12 -56C-12 -62 -8 -70 0 -82Z', c.u('water'), ` stroke="#0284C7" stroke-width="1"`),
  water: (c) => smallPot(c, '#38BDF8', 'clay') + p('M0 -64C7 -54 10 -48 10 -43C10 -36 -10 -36 -10 -43C-10 -48 -7 -54 0 -64Z', c.u('water')),
  // fire & fragrance
  kapoor: (c) => plate(c, 44, 56) + shRc(c, -34, 16, 22, 18, 4, '#FFFFFF') + shRc(c, 10, 18, 22, 18, 4, '#FAFAF9') + shRc(c, -12, 6, 24, 20, 4, '#FFFFFF') + flame(c, 0, 8, 0.7),
  agarbatti: (c) =>
    el(0, 48, 30, 8, c.u('brass')) +
    sh(c, 'M-10 48C-10 30 -4 22 0 22C4 22 10 30 10 48Z', colors.gold) +
    st('M0 24L-22 -46M0 24L0 -54M0 24L22 -46', '#7C2D12', 2.4) +
    ci(-22, -46, 2.2, '#F97316') +
    ci(0, -54, 2.2, '#F97316') +
    ci(22, -46, 2.2, '#F97316') +
    smoke(-24, -50) +
    smoke(2, -58),
  dhoop: (c) =>
    plate(c, 46, 56) +
    p('M-36 40L-26 10L-16 40Z', '#7C4A21') +
    p('M-6 40L4 4L14 40Z', '#8B5A2B') +
    p('M22 40L32 12L42 40Z', '#7C4A21') +
    ci(4, 5, 2.4, '#F97316') +
    smoke(4, 0) +
    smoke(32, 8),
  cottonWicks: (c) => {
    let s = plate(c, 44, 62);
    for (const [x, y] of [
      [-30, 30],
      [-8, 34],
      [16, 30],
      [-18, 16],
      [6, 14],
    ])
      s += p(`M${x} ${y}C${x - 10} ${y} ${x - 10} ${y - 10} ${x} ${y - 20}C${x + 10} ${y - 10} ${x + 10} ${y} ${x} ${y}Z`, '#FFFFFF', ` stroke="#E7DCC8" stroke-width="1"`);
    return s + st('M26 40C40 30 48 10 54 -20M34 42C46 30 54 10 58 -16', '#FFFFFF', 3.4) + st('M26 40C40 30 48 10 54 -20M34 42C46 30 54 10 58 -16', '#E7DCC8', 0.6);
  },
  matchbox: (c) => slab(c, -46, -4, 78, 42, 22, '#B91C1C') + rc(-40, 4, 66, 26, 2, '#FDE68A') + ci(-8, 17, 8, colors.saffron) + flame(c, -8, 12, 0.18) + g(tr(40, 46, 1, -60), rc(-1.6, -30, 3.2, 30, 1, '#E7C9A0') + el(0, -32, 3, 4, '#B91C1C')),
  // leaves & flowers
  marigold: (c) => {
    let s = el(0, 46, 58, 12, '#B7791F') + el(0, 42, 52, 9, '#D9A441');
    for (const [x, y, r] of [
      [-28, 30, 16],
      [6, 34, 17],
      [36, 28, 15],
      [-12, 10, 16],
      [22, 8, 15],
    ])
      s += marigold(x, y, r);
    return s + el(-52, 54, 4, 2.4, '#F59E0B') + el(50, 56, 4, 2.4, '#EA580C');
  },
  garlands: (c) =>
    st('M-44 -56C-56 -10 -40 40 0 46C40 40 56 -10 44 -56', '#EA580C', 14) +
    st('M-44 -56C-56 -10 -40 40 0 46C40 40 56 -10 44 -56', '#F59E0B', 11, ' stroke-dasharray="0.1 10"') +
    st('M-44 -56C-56 -10 -40 40 0 46C40 40 56 -10 44 -56', '#B91C1C', 5, ' stroke-dasharray="0.1 20"') +
    st('M-44 -56C-30 -66 30 -66 44 -56', '#4D7C0F', 2) +
    st('M0 50V60M-4 50L-8 62M4 50L8 62', '#B91C1C', 3) +
    marigold(0, 50, 8),
  hibiscus: (c) => leaf(-16, 30, 40, 13, -70, '#4D7C0F') + leaf(16, 34, 38, 12, 70, '#3F6212') + hibiscus(-14, 0, 34, 8) + hibiscus(28, 30, 22, 30),
  whiteFlowers: (c) =>
    leaf(-20, 20, 40, 13, -60, '#3F6212') +
    leaf(10, 20, 40, 13, 40, '#4D7C0F') +
    leaf(-4, 30, 34, 11, 170, '#65A30D') +
    st('M-50 40C-60 10 -30 -14 0 -10C30 -6 54 14 40 40C28 58 -40 60 -50 40Z', '#FFFFFF', 7, ' stroke-dasharray="0.1 8"') +
    st('M-50 40C-60 10 -30 -14 0 -10C30 -6 54 14 40 40C28 58 -40 60 -50 40Z', '#86A855', 1) +
    jasmine(-6, 16, 22) +
    jasmine(24, 30, 14, 20) +
    jasmine(-30, 32, 13, 40),
  mangoLeaves: (c) => [-52, -28, -6, 16, 40].map((a, i) => leaf(0, 56, 92 - Math.abs(a) * 0.5, 13, a, i % 2 ? '#65A30D' : '#3F6212')).join('') + rc(-8, 42, 16, 10, 3, '#DC2626'),
  betelLeaves: () => betelLeaf(-26, 52, 1.2, -32) + betelLeaf(26, 52, 1.2, 32) + betelLeaf(0, 56, 1.35, 0),
  durva: () => durva(-6, 56, 1, 2) + durva(6, 56, -1, 2) + leaf(0, 56, 100, 3, 0, '#4D7C0F', false) + rc(-10, 34, 20, 8, 3, '#DC2626'),
  bilva: () => bilva(-22, 50, 2.1, -16) + bilva(26, 54, 1.8, 24) + st('M-22 50L-14 64M26 54L20 66', '#4D7C0F', 3),
  tulsi: () => {
    let s = st('M0 64C-2 30 2 0 0 -56', '#3F6212', 3);
    for (let i = 0; i < 6; i++) {
      const y = 50 - i * 19;
      const len = 30 - i * 3.6;
      s += leaf(0, y, len, len * 0.36, -62, '#4D7C0F') + leaf(0, y - 4, len, len * 0.36, 62, '#3F6212');
    }
    return s + st('M0 -54V-72', '#7E22CE', 5, ' stroke-dasharray="0.1 4"') + st('M0 -40L-14 -58M0 -40L14 -58', '#7E22CE', 3.6, ' stroke-dasharray="0.1 4"');
  },
  bananaLeaves: (c) => bananaLeaf(c, 0, 10, 0.72, -28) + bananaLeaf(c, 6, 26, 0.62, -8),
  bananaStems: (c) => bananaPlant(c, -20, 62, 0.6, -1) + bananaPlant(c, 22, 64, 0.56, 1),
  dhatura: (c) =>
    leaf(-8, 40, 46, 16, -40, '#4D7C0F') +
    g(
      tr(-12, 4, 1, -28),
      p('M-5 44C-4 24 -6 4 -16 -18L-26 -24L-14 -30L-6 -40L2 -31L14 -36L18 -24L26 -14L12 -14C6 6 5 26 5 44Z', '#FFFFFF', ` stroke="#D6D3D1" stroke-width="1.2"`) +
        p('M-6 44C-6 34 -5 28 -4 24H4C5 28 6 34 6 44Z', '#65A30D') +
        st('M0 22L-8 -26M0 22L8 -28M0 22L0 -34', '#E9D5FF', 1.4),
    ) +
    shCi(c, 34, 38, 17, '#65A30D') +
    ci(34, 38, 19, 'none', dots('#3F6212', 3.4, 6)) +
    ci(34, 38, 11, 'none', dots('#3F6212', 2.6, 6)) +
    p('M26 22L34 14L42 22Z', '#4D7C0F'),
  kusha: () =>
    [-12, -7, -2, 3, 8].map((a, i) => leaf(-4 + i * 2, 60, 120, 2.6, a, i % 2 ? '#A3A35A' : '#84914A', false)).join('') +
    rc(-12, 26, 24, 6, 2, '#B7791F') +
    el(38, 40, 16, 10, 'none', ` stroke="#84914A" stroke-width="3.4"`),
  lotus: (c) => el(-26, 54, 34, 8, '#4D7C0F') + el(30, 56, 30, 7, '#3F6212') + lotus(c, -4, 50, 1.05) + g(tr(46, 30, 1, 20), st('M0 26V-6', '#4D7C0F', 3) + p('M0 -30C10 -22 10 -10 0 -4C-10 -10 -10 -22 0 -30Z', '#F472B6')),
  // vessels & tools
  kalash: (c) => kalash(c, 0, 62, 1.02, { metal: 'copper' }),
  diya: (c) => diya(c, -22, 18, 0.95) + diya(c, 30, 34, 0.7),
  pujaThali: (c) => {
    let s = plate(c, 30, 70);
    s += g(tr(-36, 18, 0.24), heapBowl(c, '#EAB308', 'smooth', ''));
    s += g(tr(-14, 26, 0.24), heapBowl(c, '#C81E1E', 'smooth', ''));
    s += g(tr(32, 24, 0.24), heapBowl(c, '#FDE68A', 'grain', '#F59E0B'));
    return s + marigold(-44, 34, 7) + marigold(48, 34, 7) + jasmine(14, 34, 6) + diya(c, 6, 18, 0.5);
  },
  panchapatra: (c) => plate(c, 46, 54) + sh(c, 'M-30 -30H18L14 40H-26Z', colors.gold) + el(-6, -30, 24, 6, '#B45309') + el(-6, -30, 20, 4, '#38BDF8') + g(tr(30, 0, 1, 22), rc(-2.4, -58, 4.8, 64, 2, c.u('brass')) + el(0, 8, 7, 5, c.u('brass'))),
  chowki: (c) => slab(c, -56, -6, 100, 16, 24, '#9A5B2E') + p('M-56 -6H44L68 -20H-32Z', '#B91C1C') + st('M-56 -6H44L68 -20', '#FCD34D', 2) + rc(-52, 10, 9, 46, 2, c.u('wood')) + rc(34, 10, 9, 46, 2, c.u('wood')) + rc(58, -2, 7, 44, 2, '#5C2E0A'),
  newVessel: (c) => smallPot(c, '#57534E', 'silver') + ci(0, 0, 6, '#FACC15') + ci(0, 0, 3, '#B91C1C') + st('M-24 -30Q0 -24 24 -30', '#FACC15', 2.4),
  abhishekamVessel: (c) => g(tr(0, 6, 1.15), flatBowl(c, '#BAE6FD', 'copper')) + jasmine(-12, 6, 7) + jasmine(14, 10, 6, 30),
  silverSpoon: (c) => g(tr(-8, 6, 0.9), flatBowl(c, '#FDF2D0', 'silver')) + g(tr(42, 0, 1, 34), el(0, 0, 9, 6, c.u('silver')) + rc(-2, 4, 4, 50, 2, c.u('silver'))),
  madhuparkam: (c) =>
    g(tr(0, 8, 0.9), flatBowl(c, '#FFF7E6', 'silver')) +
    st('M-14 14q8 -6 16 0q6 4 12 0', '#D97706', 3) +
    g(tr(44, 4, 1, 30), rc(-2, -44, 4, 44, 2, c.u('silver')) + el(0, 2, 7, 5, c.u('silver'))),
  cookingVessels: (c) => g(tr(-12, 12), smallPot(c, '#78716C', 'silver')) + g(tr(40, 0, 1, 24), rc(-3, -60, 6, 70, 3, c.u('silver')) + el(0, 14, 12, 8, c.u('silver'))),
  pujaBell: (c) => bell(c),
  smallBowls: (c) => smallBowls(c, ['#EAB308', '#C81E1E', '#E8C9A0', '#FDE68A']),
  pujaMat: (c) =>
    p('M-58 52L-30 30H62L34 52Z', '#B91C1C') +
    st('M-50 46L-27 34H54', '#FCD34D', 2) +
    g(tr(0, 4, 1, -8), shRc(c, -56, -16, 104, 34, 6, '#B91C1C') + st('M-50 -10H44M-50 12H44', '#FCD34D', 2.4) + st('M-50 -4H44M-50 6H44', '#15803D', 1.4) + el(48, 1, 9, 17, '#7F1D1D') + st('M48 -8a7 9 0 1 1 -1 18a5 6 0 1 1 1 -12a3 3 0 1 1 -1 6', '#FCA5A5', 1.2)),
  towel: (c) => cloth(c, [['#FFFFFF', '#38BDF8'], ['#FFFFFF', '#DC2626']]),
  redCloth: (c) => cloth(c, [['#B91C1C', colors.gold]]),
  yellowCloth: (c) => cloth(c, [['#EAB308', '#B91C1C']]),
  whiteCloth: (c) => cloth(c, [['#FAFAF9', '#D6D3D1']]),
  navagrahaCloth: (c) => cloth(c, ['#DC2626', '#F8FAFC', '#B91C1C', '#16A34A', '#FACC15', '#FFFFFF', '#1E3A8A', '#57534E', '#A16207'].map((x) => [x] as [string])),
  blousePiece: (c) => cloth(c, [['#15803D', colors.gold], ['#9D174D', colors.gold]]),
  dhoti: (c) => cloth(c, [['#FFFBF2', colors.gold]]),
  uttariyam: (c) => cloth(c, [['#FEF3C7', '#B91C1C'], ['#FEF3C7', colors.gold], ['#FEF3C7', '#B91C1C']]),
  giftClothes: (c) => cloth(c, [['#7E22CE', colors.gold], ['#B91C1C', colors.gold], ['#15803D', colors.gold]]) + st('M-14 7V45', '#DC2626', 3.4),
  newClothes: (c) => cloth(c, [['#F97316', colors.gold], ['#FFFBF2', colors.gold]]),
  // sticks & havan
  mangoWood: (c) => sticks(c, ['#8B5A2B', '#7C4A21', '#9A6A3A', '#7C4A21', '#8B5A2B']),
  palashaSamidha: (c) => sticks(c, ['#A0522D', '#8B4513', '#A0522D', '#8B4513']) + leaf(-40, -36, 30, 12, -30, '#4D7C0F') + leaf(-40, -36, 34, 13, 10, '#3F6212') + leaf(-40, -36, 30, 12, 50, '#4D7C0F'),
  navagrahaSamidha: (c) => sticks(c, ['#8B5A2B', '#A0522D', '#6B4423', '#9A6A3A', '#7C4A21', '#B07A3C', '#5C3A1A', '#84914A', '#A3A35A']),
  homamHerbs: (c) => sticks(c, ['#6B4423', '#84914A', '#7C4A21', '#65A30D'], '#FACC15') + leaf(-48, -8, 24, 8, -70, '#4D7C0F') + leaf(-48, -8, 22, 7, -110, '#65A30D'),
  cowDungCakes: (c) => {
    let s = '';
    for (let i = 0; i < 4; i++) s += el(i % 2 ? 4 : -4, 48 - i * 14, 46, 12, '#6B4E2E') + el(i % 2 ? 4 : -4, 44 - i * 14, 44, 10, '#8A6A45');
    return s + st('M-20 2l6 2M10 4l6 -2M-6 6l4 1', '#5C4128', 1.6);
  },
  havanKund: (c) => g(tr(0, 12, 0.56), homam(c, 'sruva').replace(/<path d="M104 -50L58 -16"[^>]*\/>/, '')),
  sruva: (c) => g(tr(0, 0, 1, 40), rc(-4, -70, 8, 104, 4, c.u('wood')) + sh(c, 'M-16 34C-16 50 16 50 16 34C16 26 -16 26 -16 34Z', '#9A5B2E') + el(0, 32, 13, 4, '#FACC15')),
  bricks: (c) => slab(c, -60, 22, 60, 22, 20, '#B45309') + slab(c, 2, 22, 60, 22, 20, '#C2410C') + slab(c, -30, -12, 60, 22, 20, '#B45309') + ci(0, 0, 4, '#FACC15') + ci(0, 0, 2, '#B91C1C'),
  soil: (c) => smallPot(c, '#78350F', 'clay') + p('M-26 -38C-16 -52 16 -52 26 -38Z', '#6B3A12') + sprout(0, -44),
  // threads & ornaments
  janeu: (c) =>
    threadLoop(c, [['#CA8A04', 9], ['#FEF3C7', 6.4], ['#EAB308', 1.2]]) +
    g('translate(0 4) scale(.94)', threadLoop(c, [['#EAB308', 1.2]])) +
    ci(0, 42, 8, '#FEF3C7', ` stroke="#CA8A04" stroke-width="2"`) +
    st('M-4 40q4 -4 8 0q-4 6 -8 0', '#CA8A04', 1.4),
  mauli: (c) => threadLoop(c, [['#DC2626', 9], ['#FACC15', 9, '6 6']]) + threadLoop(c, [['#B91C1C', 1]]).replace(/rx="50" ry="38"/, 'rx="40" ry="28"'),
  vrathamThread: (c) => threadLoop(c, [['#EAB308', 4]], '#DC2626') + marigold(0, -34, 7),
  pasupuDaram: (c) => threadLoop(c, [['#CA8A04', 7], ['#FACC15', 4.4]]) + g(tr(0, 4), threadLoop(c, [['#EAB308', 3]]).replace(/rx="50" ry="38"/, 'rx="38" ry="26"')),
  rudraksha: (c) => el(0, -4, 48, 44, 'none', dots('#7C2D12', 11, 12.6)) + el(0, -4, 48, 44, 'none', dots('#A0522D', 6, 12.6)) + ci(0, 40, 8, '#7C2D12') + st('M0 48V64M-4 48L-8 62M4 48L8 62', '#DC2626', 2.4),
  bangles: (c) => [0, 1, 2, 3, 4].map((i) => el(0, 30 - i * 9, 46, 15, 'none', ` stroke="${['#DC2626', colors.gold, '#16A34A', colors.gold, '#DC2626'][i]}" stroke-width="6"`)).join(''),
  mangalyam: (c) => st('M-44 -50C-44 10 -20 40 0 40C20 40 44 10 44 -50', '#1C1917', 4.6, ' stroke-dasharray="0.1 5.6"') + st('M-44 -50C-44 10 -20 40 0 40C20 40 44 10 44 -50', colors.gold, 1) + ci(-9, 46, 10, c.u('gold')) + ci(9, 46, 10, c.u('gold')) + ci(-9, 46, 4, '#B91C1C') + ci(9, 46, 4, '#B91C1C'),
  ornaments: (c) => st('M-44 -46C-44 8 -20 30 0 30C20 30 44 8 44 -46', colors.gold, 6, ' stroke-dasharray="0.1 9"') + st('M-36 -46C-36 0 -18 18 0 18C18 18 36 0 36 -46', colors.goldDeep, 1.4) + p('M0 26L14 42L0 62L-14 42Z', c.u('gold')) + ci(0, 42, 5, '#DC2626') + ci(-24, 18, 3, '#16A34A') + ci(24, 18, 3, '#16A34A'),
  rings: (c) => ci(-16, 16, 22, 'none', ` stroke="${colors.goldDeep}" stroke-width="7"`) + ci(-16, 16, 22, 'none', ` stroke="#FCD34D" stroke-width="3"`) + ci(-16, -8, 6, '#DC2626') + ci(18, 26, 20, 'none', ` stroke="${colors.goldDeep}" stroke-width="6"`) + ci(18, 26, 20, 'none', ` stroke="#FCD34D" stroke-width="2.6"`) + ci(18, 4, 5, '#FFFFFF', ` stroke="#A8A29E" stroke-width="1"`),
  toeRings: (c) =>
    [-24, 24]
      .map(
        (x) =>
          ci(x, 14, 18, 'none', ` stroke="#57534E" stroke-width="8"`) +
          ci(x, 14, 18, 'none', ` stroke="#D6D3D1" stroke-width="5"`) +
          ci(x, 14, 18, 'none', ` stroke="#FFFFFF" stroke-width="1.6"`) +
          ci(x, -4, 7, c.u('silver'), ` stroke="#57534E" stroke-width="1.6"`) +
          ci(x, -4, 2.4, '#DC2626'),
      )
      .join('') +
    st('M-60 50Q0 68 60 50', '#78716C', 4, ' stroke-dasharray="0.1 6"') +
    st('M-60 50Q0 68 60 50', '#D6D3D1', 1),
  coins: (c) => coinStack(c, -22, 46, 22, 5) + coin(c, 26, 24, 18) + coin(c, 34, 50, 14),
  pancharatna: (c) =>
    p('M-60 36L-40 6H60L40 36Z', '#B91C1C') +
    [
      ['#DC2626', -26, 18],
      ['#16A34A', 0, 12],
      ['#2563EB', 26, 18],
      ['#F8FAFC', -10, 28],
      ['#FACC15', 16, 28],
    ]
      .map(([col, x, y]) => g(tr(+x, +y), p('M0 -9L8 -3L5 7H-5L-8 -3Z', col as string, ` stroke="#000000" stroke-opacity=".2" stroke-width=".8"`) + p('M0 -9L8 -3L0 0L-8 -3Z', '#FFFFFF', op(0.4))))
      .join(''),
  haldiKumkumPackets: (c) =>
    [
      [-24, '#EAB308', -8],
      [24, '#C81E1E', 8],
    ]
      .map(([x, col, a]) => g(tr(+x, 10, 1, +a), sh(c, 'M-22 -40H22V40C22 44 18 46 14 46H-14C-18 46 -22 44 -22 40Z', col as string) + st('M-22 -40H22', '#FFFFFF', 3, ' stroke-dasharray="2 2"') + ci(0, 6, 8, '#FFFFFF', op(0.6))))
      .join(''),
  jeelakarraBellam: (c) => betelLeaf(0, 56, 1.5, 0) + shCi(c, 0, -2, 18, '#B7791F') + st('M-8 -6l3 -1M2 -10l3 1M6 2l3 -1M-6 6l3 1', '#3F2A10', 2),
  // idols, frames, yantras
  ganeshIdol: (c) => photoFrame(c, g(tr(0, 0, 0.4), modak(c, 0, -8, 1) + modak(c, -22, 24, 1) + modak(c, 22, 24, 1)) + durva(-24, 34, 1, 0.5) + durva(24, 34, -1, 0.5)),
  satyanarayanaPhoto: (c) => photoFrame(c, namam(c, 0, -4, 0.48)),
  srinivasaPhoto: (c) => photoFrame(c, namam(c, 0, -4, 0.48) + ci(-26, 30, 4, '#F472B6') + ci(26, 30, 4, '#F472B6')),
  shivling: (c) => g(tr(0, -10, 0.68), linga(c, 'aradhana')),
  shivaPhoto: (c) => photoFrame(c, g(tr(0, -4, 0.4), linga(c, 'uma'))),
  kedaraPhoto: (c) => photoFrame(c, g(tr(0, -2, 0.42), linga(c, 'rudra'))),
  lakshmiPhoto: (c) => photoFrame(c, lotus(c, 0, 26, 0.62) + coin(c, -22, -30, 5) + coin(c, 22, -30, 5) + coin(c, 0, -40, 5)),
  durgaPhoto: (c) => photoFrame(c, trishul(c, 0, -4, 0.42, { cloth: true })),
  hanumanIdol: (c) => photoFrame(c, g(tr(0, 2, 0.48), mHanuman(c).replace(/<circle[^>]*opacity="0.14"\/>/, ''))),
  saraswatiPhoto: (c) => photoFrame(c, g(tr(0, 0, 0.36), mVeena(c))),
  guruPaduka: (c) => g('scale(.72)', paduka(c, -26, 0, -8) + paduka(c, 26, 0, 8)) + marigold(0, 56, 7) + marigold(-46, 40, 6) + marigold(46, 40, 6),
  navagrahaPhoto: (c) => photoFrame(c, g(tr(0, 0, 0.38), mNavagraha(c))),
  deityPhoto: (c) => photoFrame(c, diya(c, 0, 10, 0.55) + petals(0, 26, 0.6)),
  varalakshmiFace: (c) => petals(0, 48, 1) + kalash(c, 0, 52, 0.92, { metal: 'brass', saree: true }),
  sudarshanaYantra: (c) => yantra(c, 'chakra'),
  deviYantra: (c) => yantra(c, 'devi'),
  vastuYantra: (c) => yantra(c, 'vastu'),
  rangoli: (c) => {
    let s = '';
    for (let i = 0; i < 8; i++) s += el(0, -26, 7, 16, i % 2 ? '#EC4899' : '#F59E0B', ` transform="rotate(${i * 45})"`);
    s += ci(0, 0, 12, '#16A34A') + ci(0, 0, 5, '#FFFFFF') + ci(0, 0, 50, 'none', dots('#FFFFFF', 4, 8));
    return g(tr(0, -8), s) + ci(0, -8, 50, 'none', dots('#7E22CE', 4, 8)).replace('stroke-dasharray="0.1 8"', 'stroke-dasharray="0.1 8" stroke-dashoffset="4"');
  },
  // books & paper
  durgaBook: (c) => book(c, '#B91C1C', 'trishul'),
  rudramBook: (c) => book(c, '#EA580C', 'linga'),
  mahanyasamBook: (c) => book(c, '#7C2D12', 'linga'),
  accountBook: (c) =>
    g(tr(0, 4, 1, -6), shRc(c, -54, -40, 108, 82, 5, '#B91C1C') + p('M54 -36L60 -32V46L54 42Z', '#F2E2B8') + st('M-54 0H54', '#FFFFFF', 2.4) + st('M0 -40V42', '#FFFFFF', 2.4) + ci(0, 0, 6, '#FFFFFF') + ci(-26, -18, 9, '#FACC15') + ci(-26, -18, 4, '#B91C1C')),
  pen: (c) => g(tr(0, 0, 1, 40), shRc(c, -7, -60, 14, 84, 6, '#1E3A8A') + rc(-7, -36, 14, 5, 0, c.u('gold')) + p('M-7 24H7L0 50Z', c.u('gold')) + st('M0 30V44', '#1E3A8A', 1.2) + rc(5, -54, 4, 30, 2, c.u('gold'))),
  slate: (c) => rc(-52, -44, 104, 80, 6, c.u('wood')) + rc(-44, -36, 88, 64, 3, '#334155') + st('M-30 -18Q-20 -26 -10 -18T10 -18M-30 0H6M-30 14H18', '#E2E8F0', 2, ' stroke-opacity=".7"') + g(tr(34, 52, 1, -20), rc(-24, -4, 48, 8, 3, '#FFFFFF') + rc(16, -4, 8, 8, 0, '#E7E5E4')),
  scroll: (c) => {
    let s = shRc(c, -40, -52, 80, 104, 3, '#FFF7E6') + rc(-46, -58, 92, 10, 5, c.u('wood')) + rc(-46, 48, 92, 10, 5, c.u('wood'));
    s += st('M0 -36V-24M-20 -24H20M-20 -24V-12M20 -24V-12M-30 -12H-10M10 -12H30M-30 -12V0M-10 -12V0M10 -12V0M30 -12V0', colors.sandalwoodSoft, 1.4);
    s += ci(0, -38, 4, colors.saffron) + [-20, 20].map((x) => ci(x, -24, 3.4, colors.saffron)).join('') + [-30, -10, 10, 30].map((x) => ci(x, 2, 3, colors.gold)).join('');
    return s + st('M-28 18H28M-28 28H20M-28 38H24', '#D6B58A', 2);
  },
  horoscope: (c) => {
    let s = shRc(c, -52, -52, 104, 104, 4, '#FFF7E6') + rc(-46, -46, 92, 92, 0, 'none', ` stroke="${colors.saffronDark}" stroke-width="2"`);
    s += st('M-23 -46V46M23 -46V46M-46 -23H46M-46 23H46', colors.saffronDark, 1.4);
    s += rc(-23, -23, 46, 46, 0, '#FFF7E6') + sparkle(0, 0, 1.6, colors.gold) + ci(-34, -34, 3, '#DC2626') + ci(34, 10, 3, colors.gold) + ci(-10, 34, 3, '#1E3A8A');
    return s;
  },
  sitePlan: (c) => {
    let s = shRc(c, -56, -50, 112, 100, 3, '#1E40AF') + st('M-46 -40H46V40H-46ZM-46 0H6V40M6 -40V-12M6 -12H46M-20 0V-40', '#BFDBFE', 1.6);
    s += st('M-56 -30H56M-56 -10H56M-56 10H56M-56 30H56M-36 -50V50M-16 -50V50M4 -50V50M24 -50V50M44 -50V50', '#3B82F6', 0.5, ' stroke-opacity=".5"');
    return s + g(tr(28, 18), p('M0 0C-10 -12 -14 -18 -14 -26C-14 -34 -8 -40 0 -40C8 -40 14 -34 14 -26C14 -18 10 -12 0 0Z', '#DC2626') + ci(0, -26, 5, '#FFFFFF'));
  },
  // home & ceremony
  cradle: (c) => g(tr(0, 0, 0.62), mCradle(c)),
  mandap: (c) => g(tr(0, 4, 0.56), mandap(c, 'lotus')),
  businessItems: (c) => slab(c, -56, 0, 78, 46, 22, '#57534E') + rc(-44, 10, 54, 10, 2, '#78716C') + ci(-17, 30, 5, c.u('gold')) + g(tr(36, 0, 1, 8), shRc(c, -18, -40, 36, 48, 3, '#B91C1C') + ci(0, -16, 5, '#FACC15')) + coin(c, 50, 50, 9) + coin(c, 32, 56, 8),
  stove: (c) =>
    rc(-56, 30, 112, 22, 4, '#44403C') +
    rc(-56, 30, 112, 6, 3, '#57534E') +
    st('M-30 30C-30 22 -16 22 -16 30M16 30C16 22 30 22 30 30', '#38BDF8', 3) +
    flame(c, -24, 28, 0.2) +
    flame(c, -10, 28, 0.2) +
    g(tr(-2, -6), sh(c, 'M-36 -24H36C36 6 24 28 0 28C-24 28 -36 6 -36 -24Z', '#A8A29E') + el(0, -24, 36, 7, '#78716C') + p('M-36 -26C-30 -40 -14 -46 0 -40C12 -48 30 -40 36 -26C30 -20 -30 -20 -36 -26Z', '#FFFFFF') + p('M28 -24C34 -16 38 -6 36 4C32 0 30 -12 26 -20Z', '#FFFFFF')),
  bhiksha: (c) => heapBowl(c, '#F7F3EA', 'grain', '#FFFFFF', '#E7DCC8', 'silver') + coin(c, 42, 44, 10) + banana(-36, 50, 0.7, 200),
  naivedyam: (c) => bananaLeaf(c, 0, 40, 0.6) + g(tr(-24, 12, 0.5), flatBowl(c, '#F5D08A')) + g(tr(24, 16, 0.5), heapBowl(c, '#F2B33D', 'smooth', '')) + laddu(c, 0, 40, 10) + leaf(-20, -6, 14, 4, -20, '#3F6212'),
  cookedRice: (c) => heapBowl(c, '#FFFFFF', 'grain', '#F5F0E6', '#FFFFFF', 'silver') + leaf(18, -24, 18, 5, 40, '#3F6212'),
  priest: (c) =>
    shRc(c, -44, -54, 88, 108, 6, '#FFF7E6') +
    rc(-18, -60, 36, 12, 4, c.u('gold')) +
    [-28, -4, 20]
      .map((y) => st(`M-30 ${y}l5 5l9 -10`, '#15803D', 3) + st(`M-6 ${y}H30`, '#D6B58A', 3))
      .join('') +
    diya(c, 0, 42, 0.28),
  vegetables: (c) =>
    el(0, 46, 58, 14, '#B7791F') +
    el(0, 42, 52, 10, '#D9A441') +
    g(tr(-20, 22, 1, -30), sh(c, 'M-26 0C-26 -10 -12 -14 0 -14C14 -14 26 -8 26 0C26 8 14 12 0 12C-12 12 -26 8 -26 0Z', '#6B21A8') + p('M-26 0C-32 -4 -34 -10 -30 -14C-28 -8 -26 -4 -22 -2Z', '#4D7C0F')) +
    shCi(c, 26, 24, 16, '#DC2626') +
    p('M18 10L26 14L34 10L28 6Z', '#4D7C0F') +
    st('M-10 38C10 32 30 34 46 28', '#16A34A', 6) +
    st('M-40 34C-30 40 -20 40 -12 36', '#65A30D', 7),
  supari: (c) =>
    plate(c, 44, 60) +
    [
      [-26, 30],
      [0, 34],
      [26, 30],
      [-13, 14],
      [13, 14],
      [0, -2],
    ]
      .map(([x, y]) => shCi(c, x, y, 12, '#9A5B2E') + st(`M${x - 7} ${y - 2}q7 -5 14 0M${x - 5} ${y + 4}q5 -3 10 0`, '#E7C9A0', 1.3, ' stroke-opacity=".8"'))
      .join(''),
  tamarind: (c) => plate(c, 40, 60) + [-24, 0, 24].map((x, i) => g(tr(x, 22, 1, -20 + i * 18), st('M-20 0C-12 -8 12 -8 20 0', '#7C4A21', 11) + st('M-20 0C-12 -8 12 -8 20 0', '#9A6A3A', 6, ' stroke-dasharray="6 3"'))).join(''),
};

/** exact slug → motif key */
const SAMAGRI_BY_SLUG: Record<string, keyof typeof S_> = {
  haldi: 'haldi',
  kumkum: 'kumkum',
  chandan: 'chandan',
  sindoor: 'sindoor',
  'abir-gulal': 'abirGulal',
  akshat: 'akshat',
  supari: 'supari',
  kapoor: 'kapoor',
  agarbatti: 'agarbatti',
  dhoop: 'dhoop',
  ghee: 'ghee',
  'til-oil': 'oil',
  'cotton-wicks': 'cottonWicks',
  janeu: 'janeu',
  mauli: 'mauli',
  gangajal: 'gangajal',
  ittar: 'ittar',
  vibhuti: 'vibhuti',
  pancharatna: 'pancharatna',
  coins: 'coins',
  matchbox: 'matchbox',
  marigold: 'marigold',
  garlands: 'garlands',
  'red-hibiscus': 'hibiscus',
  'white-flowers': 'whiteFlowers',
  'mango-leaves': 'mangoLeaves',
  'betel-leaves': 'betelLeaves',
  durva: 'durva',
  bilva: 'bilva',
  tulsi: 'tulsi',
  'banana-leaves': 'bananaLeaves',
  'banana-stems': 'bananaStems',
  dhatura: 'dhatura',
  kusha: 'kusha',
  rice: 'rice',
  wheat: 'wheat',
  navadhanya: 'navadhanya',
  'black-til': 'blackTil',
  jau: 'jau',
  poha: 'poha',
  laja: 'laja',
  coconut: 'coconut',
  'dry-coconut': 'dryCoconut',
  fruits: 'fruits',
  bananas: 'bananas',
  panchmeva: 'panchmeva',
  mishri: 'mishri',
  jaggery: 'jaggery',
  sweets: 'sweets',
  modak: 'modak',
  sugarcane: 'sugarcane',
  sooji: 'sooji',
  sugar: 'sugar',
  milk: 'milk',
  curd: 'curd',
  honey: 'honey',
  'sugarcane-juice': 'sugarcaneJuice',
  'tender-coconut': 'tenderCoconut',
  'rose-water': 'roseWater',
  'havan-samagri': 'havanSamagri',
  'mango-wood': 'mangoWood',
  'navagraha-samidha': 'navagrahaSamidha',
  guggul: 'guggul',
  'cow-dung-cakes': 'cowDungCakes',
  'havan-kund': 'havanKund',
  kalash: 'kalash',
  'red-cloth': 'redCloth',
  'yellow-cloth': 'yellowCloth',
  'white-cloth': 'whiteCloth',
  'navagraha-cloth': 'navagrahaCloth',
  'puja-thali': 'pujaThali',
  diya: 'diya',
  panchapatra: 'panchapatra',
  chowki: 'chowki',
  'ganesh-idol': 'ganeshIdol',
  'satyanarayana-photo': 'satyanarayanaPhoto',
  shivling: 'shivling',
  'vastu-yantra': 'vastuYantra',
  'new-vessel': 'newVessel',
  rangoli: 'rangoli',
  'lakshmi-photo': 'lakshmiPhoto',
  'durga-photo': 'durgaPhoto',
  'kedareswara-photo': 'kedaraPhoto',
  'uma-maheshwara-photo': 'shivaPhoto',
  'varalakshmi-face': 'varalakshmiFace',
  'hanuman-idol': 'hanumanIdol',
  'saraswati-photo': 'saraswatiPhoto',
  'guru-paduka': 'guruPaduka',
  'srinivasa-padmavathi-photo': 'srinivasaPhoto',
  'navagraha-photo': 'navagrahaPhoto',
  'shiva-parvati-idols': 'shivaPhoto',
  'deity-photo': 'deityPhoto',
  'sudarshana-yantra': 'sudarshanaYantra',
  'devi-yantra': 'deviYantra',
  'puja-bell': 'pujaBell',
  'small-bowls': 'smallBowls',
  'puja-mat': 'pujaMat',
  towel: 'towel',
  'abhishekam-vessel': 'abhishekamVessel',
  'blouse-piece': 'blousePiece',
  dhoti: 'dhoti',
  uttariyam: 'uttariyam',
  'foundation-bricks': 'bricks',
  'vratham-thread': 'vrathamThread',
  'pasupu-daram': 'pasupuDaram',
  bangles: 'bangles',
  'haldi-kumkum-packets': 'haldiKumkumPackets',
  'jeelakarra-bellam': 'jeelakarraBellam',
  rudraksha: 'rudraksha',
  lotus: 'lotus',
  talambralu: 'talambralu',
  'rice-flour': 'riceFlour',
  lemons: 'lemons',
  cardamom: 'cardamom',
  'palasha-samidha': 'palashaSamidha',
  sruva: 'sruva',
  'homam-herbs': 'homamHerbs',
  'durga-saptashati-book': 'durgaBook',
  'rudram-book': 'rudramBook',
  'mahanyasam-book': 'mahanyasamBook',
  'account-book': 'accountBook',
  pen: 'pen',
  'slate-chalk': 'slate',
  dal: 'dal',
  vegetables: 'vegetables',
  tamarind: 'tamarind',
  salt: 'salt',
  spices: 'spices',
  'cooking-oil': 'cookingOil',
  'clean-water': 'water',
  'gotra-details': 'scroll',
  'horoscope-details': 'horoscope',
  'site-plan': 'sitePlan',
  'new-clothes': 'newClothes',
  mangalyam: 'mangalyam',
  'wedding-ornaments': 'toeRings',
  ornaments: 'ornaments',
  rings: 'rings',
  'gift-clothes': 'giftClothes',
  naivedyam: 'naivedyam',
  'cooked-rice': 'cookedRice',
  madhuparkam: 'madhuparkam',
  'silver-spoon': 'silverSpoon',
  cradle: 'cradle',
  'kalyana-mandapam': 'mandap',
  'mandapam-items': 'mandap',
  'business-items': 'businessItems',
  'cooking-vessels': 'cookingVessels',
  stove: 'stove',
  'bhiksha-items': 'bhiksha',
  'priest-specified': 'priest',
  soil: 'soil',
};

type SKey = keyof typeof S_;
/** keyword fallbacks for items added later — tried in order against the slug */
const SAMAGRI_RULES: [RegExp, SKey][] = [
  [/yantra/, 'vastuYantra'],
  [/paduka/, 'guruPaduka'],
  [/linga|shiv/, 'shivaPhoto'],
  [/photo|idol|picture|frame|murti|vigraha/, 'deityPhoto'],
  [/book|pustak|katha/, 'durgaBook'],
  [/pen|pencil|slate|chalk/, 'slate'],
  [/thread|daram|sutra|mauli|kalava/, 'vrathamThread'],
  [/mangal|mangalsutra/, 'mangalyam'],
  [/ring/, 'rings'],
  [/bangle/, 'bangles'],
  [/ornament|jewel|necklace/, 'ornaments'],
  [/saree|sari|dhoti|vastra|cloth|towel|blouse|shawl|angavastr/, 'redCloth'],
  [/coconut/, 'coconut'],
  [/banana|plantain/, 'bananas'],
  [/betel|paan|tamala/, 'betelLeaves'],
  [/mango-leaf|mango-leaves/, 'mangoLeaves'],
  [/leaf|leaves|patra/, 'betelLeaves'],
  [/garland|mala$/, 'garlands'],
  [/rose|jasmine|mallige|mogra|flower|pushp|puvvu/, 'whiteFlowers'],
  [/marigold|genda|banti/, 'marigold'],
  [/lotus|kamal/, 'lotus'],
  [/tulsi|tulasi/, 'tulsi'],
  [/bilva|bel/, 'bilva'],
  [/durva|garika/, 'durva'],
  [/darbha|kusha|dharbha/, 'kusha'],
  [/samidha|wood|stick|log/, 'mangoWood'],
  [/kund/, 'havanKund'],
  [/agarbatti|incense|agarbathi/, 'agarbatti'],
  [/dhoop|sambrani/, 'dhoop'],
  [/camphor|kapoor|karpur/, 'kapoor'],
  [/wick|vatti|batti/, 'cottonWicks'],
  [/ghee|neyyi/, 'ghee'],
  [/oil|nune/, 'oil'],
  [/honey/, 'honey'],
  [/milk|paalu/, 'milk'],
  [/curd|yogurt|perugu/, 'curd'],
  [/water|jal|neeru/, 'water'],
  [/haldi|turmeric|pasupu/, 'haldi'],
  [/kumkum|kumkuma/, 'kumkum'],
  [/sindoor|sindur/, 'sindoor'],
  [/chandan|sandal|gandham/, 'chandan'],
  [/vibhuti|bhasma/, 'vibhuti'],
  [/coin|dakshina|money/, 'coins'],
  [/supari|betel-nut|vakka/, 'supari'],
  [/sesame|til|nuvvulu/, 'blackTil'],
  [/dhanya|grain/, 'navadhanya'],
  [/rice|biyyam|akshat/, 'rice'],
  [/flour/, 'riceFlour'],
  [/wheat|barley|jau/, 'wheat'],
  [/dal|pulse|lentil|pappu/, 'dal'],
  [/sugar|mishri/, 'sugar'],
  [/salt/, 'salt'],
  [/jaggery|bellam|gud/, 'jaggery'],
  [/dry-fruit|dryfruit|cashew|almond|raisin|meva|dates/, 'panchmeva'],
  [/laddu|sweet|prasad|naivedy|mithai|modak/, 'sweets'],
  [/fruit|apple|orange|pomegranate|lemon/, 'fruits'],
  [/vegetable|kuragaya|sabzi/, 'vegetables'],
  [/spice|masala|pepper|cardamom|clove|jeera|cumin/, 'spices'],
  [/kalash|kalasam|lota|chembu|pot|vessel|bowl|tumbler|glass/, 'kalash'],
  [/thali|plate|tray|pallem/, 'pujaThali'],
  [/diya|deep|lamp|deepam|kundi/, 'diya'],
  [/bell|ganta/, 'pujaBell'],
  [/match/, 'matchbox'],
  [/mat|asana|chowki|peeta|stool/, 'chowki'],
  [/brick|stone/, 'bricks'],
  [/soil|mud|mitti|earth/, 'soil'],
  [/gem|ratna|navaratna/, 'pancharatna'],
  [/rudraksh/, 'rudraksha'],
  [/rangoli|muggu|kolam/, 'rangoli'],
];

interface Tint {
  bg: [string, string];
  ring: string;
}
const SAMAGRI_TINTS: Record<string, Tint & { fallback: SKey }> = {
  'Puja Essentials': { bg: ['#FFF7E3', '#FBD58F'], ring: colors.marigold, fallback: 'pujaThali' },
  'Flowers & Leaves': { bg: ['#F5F9E8', '#CFE3A4'], ring: '#65A30D', fallback: 'marigold' },
  'Grains & Pulses': { bg: ['#FCF5E3', '#E9D09A'], ring: '#B7791F', fallback: 'rice' },
  'Fruits, Sweets & Prasad': { bg: ['#FFF2E5', '#F9BE91'], ring: colors.saffron, fallback: 'fruits' },
  'Abhishekam Dravya': { bg: ['#EEF7F8', '#BBDCE4'], ring: '#0E7490', fallback: 'milk' },
  'Havan Materials': { bg: ['#FFEBD6', '#F3A06A'], ring: colors.vermilion, fallback: 'havanKund' },
  'Vessels, Cloth & Idols': { bg: ['#FCEEEA', '#EDBFB2'], ring: '#9F1239', fallback: 'kalash' },
  'Books & Stationery': { bg: ['#F5F1FA', '#D8CDE8'], ring: '#6D28D9', fallback: 'durgaBook' },
  'Groceries (Swayampakam)': { bg: ['#F7F4E7', '#DDD3AA'], ring: '#65772B', fallback: 'dal' },
  'Keep Ready at Home': { bg: ['#F8F2EA', '#E2CFB8'], ring: colors.sandalwoodSoft, fallback: 'pujaThali' },
};
const DEFAULT_TINT: Tint & { fallback: SKey } = { bg: [colors.parchment, colors.sandDeep], ring: colors.gold, fallback: 'diya' };

function samagriMotif(i: SamagriArtInput, tint: { fallback: SKey }): Motif {
  const slug = (i.slug || '').toLowerCase();
  const key = SAMAGRI_BY_SLUG[slug];
  if (key) return S_[key];
  for (const [re, k] of SAMAGRI_RULES) if (re.test(slug)) return S_[k];
  return S_[tint.fallback];
}

/** Complete standalone SVG string, viewBox "0 0 200 200" (square). */
export function samagriArtworkSvg(i: SamagriArtInput): string {
  const slug = i.slug || 'samagri';
  const id = idFor('s', slug);
  const c = makeCtx(id, hash(slug));
  const tint = SAMAGRI_TINTS[i.category] ?? DEFAULT_TINT;
  const motif = samagriMotif(i, tint)(c);
  const body =
    rc(0, 0, 200, 200, 0, `url(#${id}bg)`) +
    ci(100, 96, 92, `url(#${id}hl)`) +
    ci(100, 100, 88, 'none', dots(tint.ring, 2.2, 6.5, 0.5)) +
    ci(0, 0, 22, 'none', dots(tint.ring, 2, 6, 0.35)) +
    ci(200, 200, 22, 'none', dots(tint.ring, 2, 6, 0.35)) +
    el(100, 164, 56, 6, colors.sandalwood, op(0.1)) +
    g('translate(100 101) scale(1.1)', motif);
  const defs =
    `<linearGradient id="${id}bg" x1="0" y1="0" x2=".35" y2="1">${stop(0, tint.bg[0])}${stop(1, tint.bg[1])}</linearGradient>` +
    `<radialGradient id="${id}hl" cx="50%" cy="50%" r="50%">${stop(0, '#FFFFFF', 0.85)}${stop(0.65, '#FFFFFF', 0.4)}${stop(1, '#FFFFFF', 0)}</radialGradient>` +
    c.defs();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><defs>${defs}</defs>${body}</svg>`;
}

/** 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) */
export function svgDataUri(svg: string): string {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Convenience: the image to show — the uploaded photo if any, else the artwork data URI. */
/** Uploaded photo → bundled deity picture (site-relative path) → generated artwork. */
export function poojaImageSrc(p: PoojaArtInput & { image_url?: string | null }): string {
  if (p.image_url && p.image_url.trim()) return p.image_url;
  const deity = poojaDeityImage(p.slug);
  return deity ? deity.src : svgDataUri(poojaArtworkSvg(p));
}

export function samagriImageSrc(i: SamagriArtInput & { image_url?: string | null }): string {
  return i.image_url && i.image_url.trim() ? i.image_url : svgDataUri(samagriArtworkSvg(i));
}
