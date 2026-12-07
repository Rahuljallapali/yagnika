/**
 * Yagnika brand system — single source of truth for both the Expo app and the Next.js web app.
 */
export const brand = {
  name: 'Yagnika',
  nameDevanagari: 'याज्ञिक',
  meaning: 'One who performs the sacred yajña',
  tagline: 'Sacred rites, rightly performed.',
  mantra: 'यज्ञो वै श्रेष्ठतमं कर्म',
  mantraTransliteration: 'Yajño vai śreṣṭhatamaṃ karma',
  mantraMeaning: 'Yajña is indeed the noblest of deeds — Śatapatha Brāhmaṇa 1.7.1.5',
  supportEmail: 'support@yagnika.app',
  deepLinkScheme: 'yagnika',
} as const;

export const colors = {
  saffron: '#EA580C',
  saffronDark: '#C2410C',
  marigold: '#D97706',
  vermilion: '#991B1B',
  parchment: '#FFFBEB',
  sand: '#FEF3C7',
  sandDeep: '#FDE68A',
  gold: '#F59E0B',
  goldDeep: '#B45309',
  sandalwood: '#451A03',
  sandalwoodSoft: '#78350F',
  ink: '#292524',
  muted: '#78716C',
  line: '#F3D9A4',
  success: '#15803D',
  danger: '#B91C1C',
  white: '#FFFFFF',
} as const;

export type BrandColor = keyof typeof colors;

export const fonts = {
  heading: 'Cinzel',
  headingAlt: 'Playfair Display',
  body: 'Plus Jakarta Sans',
} as const;

/**
 * Logo geometry (viewBox 0 0 120 120). Both platforms render these exact paths so the
 * mark is pixel-identical on the splash screen, app header, favicon and web nav.
 */
export const logoMark = {
  viewBox: '0 0 120 120',
  halo: { cx: 60, cy: 50, r: 44, color: '#FDE68A' },
  ring: { cx: 60, cy: 60, r: 56, stroke: colors.gold, strokeWidth: 2, dasharray: '0.1 7' },
  flameGradient: [colors.vermilion, colors.saffron, colors.gold] as const,
  bowlGradient: [colors.gold, colors.goldDeep] as const,
  flame: 'M60 12 C71 28 77 40 73 54 C70 63 64 67 60 67 C56 67 50 63 47 54 C43 40 49 28 60 12 Z',
  flameCore: 'M60 34 C65 42 67 50 64 56 C63 59 61.5 60.5 60 60.5 C58.5 60.5 57 59 56 56 C53 50 55 42 60 34 Z',
  flameCoreColor: colors.sand,
  wick: { x: 59, y: 63, width: 2, height: 8, rx: 1, color: colors.sandalwood },
  bowl: 'M28 70 H92 C90 82 77 90 60 90 C43 90 30 82 28 70 Z',
  rim: 'M28 70 H92',
  rimColor: colors.sandalwood,
  petals: [
    { d: 'M56 92 C44 92 34 96 26 102 C36 104 48 100 56 92 Z', color: colors.saffron },
    { d: 'M64 92 C76 92 86 96 94 102 C84 104 72 100 64 92 Z', color: colors.saffron },
    { d: 'M58 91 C50 94 44 100 42 108 C50 106 56 100 58 91 Z', color: colors.saffronDark },
    { d: 'M62 91 C70 94 76 100 78 108 C70 106 64 100 62 91 Z', color: colors.saffronDark },
    { d: 'M60 90 C54 98 54 106 60 112 C66 106 66 98 60 90 Z', color: colors.vermilion },
  ],
} as const;

/** Full standalone SVG markup of the mark (used for favicons, PDFs and emails). */
export const logoMarkSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><radialGradient id="h" cx="50%" cy="38%" r="55%"><stop offset="0" stop-color="#FDE68A" stop-opacity="0.95"/><stop offset="1" stop-color="#FDE68A" stop-opacity="0"/></radialGradient><linearGradient id="f" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${colors.vermilion}"/><stop offset="0.45" stop-color="${colors.saffron}"/><stop offset="1" stop-color="${colors.gold}"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${colors.gold}"/><stop offset="1" stop-color="${colors.goldDeep}"/></linearGradient></defs><circle cx="60" cy="50" r="44" fill="url(#h)"/><circle cx="60" cy="60" r="56" fill="none" stroke="${colors.gold}" stroke-width="2" stroke-dasharray="0.1 7" stroke-linecap="round"/><path d="${logoMark.flame}" fill="url(#f)"/><path d="${logoMark.flameCore}" fill="${colors.sand}"/><rect x="59" y="63" width="2" height="8" rx="1" fill="${colors.sandalwood}"/><path d="${logoMark.bowl}" fill="url(#g)"/><path d="${logoMark.rim}" stroke="${colors.sandalwood}" stroke-width="2.5" stroke-linecap="round"/>${logoMark.petals
  .map((p) => `<path d="${p.d}" fill="${p.color}"/>`)
  .join('')}</svg>`;
