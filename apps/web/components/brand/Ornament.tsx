import { cn } from '@/lib/utils';

/** ——— ❖ ——— ornamental divider. */
export function Ornament({ className, glyph = '❖' }: { className?: string; glyph?: string }) {
  return (
    <div className={cn('ornament my-6', className)} role="separator" aria-hidden>
      <span className="text-sm leading-none">{glyph}</span>
    </div>
  );
}

/** Section heading with an eyebrow and an ornamental flourish. */
export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = 'left',
  className,
  as: Tag = 'h2',
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  align?: 'left' | 'center';
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
}) {
  return (
    <div className={cn(align === 'center' && 'text-center', className)}>
      {eyebrow && <p className="eyebrow">{eyebrow}</p>}
      <Tag className={cn('mt-1 text-2xl font-bold text-balance sm:text-3xl', Tag === 'h1' && 'text-3xl sm:text-4xl')}>{title}</Tag>
      {subtitle && <p className={cn('mt-2 max-w-2xl text-sandalwood-soft', align === 'center' && 'mx-auto')}>{subtitle}</p>}
    </div>
  );
}

/** Inline mandala SVG used as decorative artwork (hero, empty states). */
export function Mandala({ className, strokeClassName = 'stroke-gold-deep' }: { className?: string; strokeClassName?: string }) {
  const petals = Array.from({ length: 16 }, (_, i) => i * 22.5);
  const outer = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="-200 -200 400 400" className={className} fill="none" aria-hidden>
      <g className={strokeClassName} strokeWidth="1.4">
        <circle r="196" />
        <circle r="186" strokeDasharray="1 6" strokeLinecap="round" />
        <circle r="126" />
        <circle r="58" />
        <circle r="34" />
        {petals.map((a) => (
          <path key={`i${a}`} transform={`rotate(${a})`} d="M0 -60 C14 -80 14 -104 0 -124 C-14 -104 -14 -80 0 -60 Z" />
        ))}
        {outer.map((a) => (
          <path key={`o${a}`} transform={`rotate(${a})`} d="M0 -128 C22 -146 24 -170 0 -192 C-24 -170 -22 -146 0 -128 Z" />
        ))}
      </g>
    </svg>
  );
}
