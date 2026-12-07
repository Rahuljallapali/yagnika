import { cn } from '@/lib/utils';

interface Palette {
  from: string;
  to: string;
  glow: string;
}

const PALETTES: Palette[] = [
  { from: '#EA580C', to: '#991B1B', glow: '#FDE68A' }, // saffron → vermilion
  { from: '#F59E0B', to: '#B45309', glow: '#FFFBEB' }, // marigold gold
  { from: '#C2410C', to: '#451A03', glow: '#FDE68A' }, // ember → sandalwood
  { from: '#D97706', to: '#7C2D12', glow: '#FEF3C7' }, // turmeric
  { from: '#B91C1C', to: '#4C0519', glow: '#FDE68A' }, // kumkum
  { from: '#0F766E', to: '#134E4A', glow: '#FDE68A' }, // tulsi (for Vishnu)
  { from: '#1E3A8A', to: '#172554', glow: '#FDE68A' }, // neela (for Shiva / grahas)
];

/** Bija-akshara / sacred glyph for a deity (rendered in Devanagari). */
export function deityGlyph(deity: string, slug = ''): string {
  const d = `${deity} ${slug}`.toLowerCase();
  if (/ganesh|ganapati|vinayak/.test(d)) return 'गं';
  if (/shiva|rudra|mahadev/.test(d)) return 'ॐ';
  if (/lakshmi/.test(d) && !/ganesh/.test(d)) return 'श्रीं';
  if (/vishnu|narayan|krishna|rama/.test(d)) return 'श्री';
  if (/graha|navagraha|shani|surya/.test(d)) return 'ग्र';
  if (/vastu/.test(d)) return 'वा';
  if (/durga|devi|kali|amba/.test(d)) return 'दुं';
  if (/hanuman/.test(d)) return 'हं';
  if (/saraswati/.test(d)) return 'ऐं';
  return 'ॐ';
}

function paletteFor(deity: string, slug: string): Palette {
  const d = `${deity} ${slug}`.toLowerCase();
  if (/shiva|rudra/.test(d)) return PALETTES[6];
  if (/vishnu|narayan/.test(d)) return PALETTES[5];
  if (/graha/.test(d)) return PALETTES[2];
  if (/vastu/.test(d)) return PALETTES[3];
  if (/ganesh|ganapati/.test(d)) return PALETTES[0];
  let h = 0;
  for (const ch of slug) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTES[h % 5];
}

/**
 * Generated pooja artwork: a temple-arch (toran) silhouette over a radial gradient with the
 * deity's sacred glyph — no remote images.
 */
export function PoojaArt({
  deity,
  slug,
  className,
  rounded = true,
}: {
  deity: string;
  slug: string;
  className?: string;
  rounded?: boolean;
}) {
  const p = paletteFor(deity, slug);
  const glyph = deityGlyph(deity, slug);
  const id = `pa-${slug}`;
  return (
    <div className={cn('relative overflow-hidden', rounded && 'rounded-t-[2rem] rounded-b-xl', className)} aria-hidden>
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <radialGradient id={`${id}-bg`} cx="50%" cy="30%" r="85%">
            <stop offset="0" stopColor={p.from} />
            <stop offset="1" stopColor={p.to} />
          </radialGradient>
          <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor={p.glow} stopOpacity="0.55" />
            <stop offset="1" stopColor={p.glow} stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="200" fill={`url(#${id}-bg)`} />
        {/* rays */}
        <g stroke={p.glow} strokeOpacity="0.12" strokeWidth="2">
          {Array.from({ length: 18 }, (_, i) => (
            <line
              key={i}
              x1="160"
              y1="96"
              x2={(160 + 260 * Math.cos((i * Math.PI) / 9)).toFixed(1)}
              y2={(96 + 260 * Math.sin((i * Math.PI) / 9)).toFixed(1)}
            />
          ))}
        </g>
        <circle cx="160" cy="96" r="78" fill={`url(#${id}-glow)`} />
        {/* mandala ring */}
        <g fill="none" stroke={p.glow} strokeOpacity="0.35">
          <circle cx="160" cy="96" r="56" strokeDasharray="1 5" strokeLinecap="round" strokeWidth="2" />
          <circle cx="160" cy="96" r="64" strokeWidth="1" />
        </g>
        {/* temple arch / toran frame */}
        <path
          d="M18 200 V92 C18 60 46 42 70 36 C96 30 120 18 160 4 C200 18 224 30 250 36 C274 42 302 60 302 92 V200"
          fill="none"
          stroke={p.glow}
          strokeOpacity="0.55"
          strokeWidth="2.5"
        />
        <path
          d="M30 200 V96 C30 68 54 54 76 48 C100 42 124 30 160 18 C196 30 220 42 244 48 C266 54 290 68 290 96 V200"
          fill="none"
          stroke={p.glow}
          strokeOpacity="0.25"
          strokeWidth="1.2"
          strokeDasharray="2 4"
        />
        {/* marigold toran beads */}
        <g fill={p.glow} fillOpacity="0.6">
          {Array.from({ length: 9 }, (_, i) => {
            const x = 64 + i * 24;
            const y = 34 + Math.abs(4 - i) * -3 + 16;
            return <circle key={i} cx={x} cy={y} r="3.2" />;
          })}
        </g>
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-deva text-6xl leading-none font-bold text-white/95 drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)] sm:text-7xl">{glyph}</span>
      </div>
    </div>
  );
}
