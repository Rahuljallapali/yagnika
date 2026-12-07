import { cn } from '@/lib/utils';

/**
 * A small animated diya: a flickering flame over a gold bowl. Used as the "live" indicator for
 * active bookings and realtime connections. `lit={false}` renders an unlit (grey) lamp.
 */
export function Diya({ size = 28, lit = true, className, label }: { size?: number; lit?: boolean; className?: string; label?: string }) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-end justify-center', className)}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {lit && <span className="diya-glow absolute top-[8%] left-1/2 h-[38%] w-[38%] -translate-x-1/2 bg-gold/40 blur-[1px]" />}
      <svg viewBox="0 0 40 40" width={size} height={size} className="relative">
        <g className={lit ? 'origin-[20px_22px] animate-flicker' : undefined}>
          <path
            d="M20 4 C25 11 27 16 25.5 21 C24.5 24 22.2 25.5 20 25.5 C17.8 25.5 15.5 24 14.5 21 C13 16 15 11 20 4 Z"
            fill={lit ? '#EA580C' : '#D6D3D1'}
          />
          <path d="M20 12 C22.5 15.5 23 19 21.6 21.4 C21 22.4 20.5 22.8 20 22.8 C19.5 22.8 19 22.4 18.4 21.4 C17 19 17.5 15.5 20 12 Z" fill={lit ? '#FDE68A' : '#F5F5F4'} />
        </g>
        <path d="M6 26 H34 C33 32 27.5 36 20 36 C12.5 36 7 32 6 26 Z" fill={lit ? '#F59E0B' : '#A8A29E'} />
        <path d="M6 26 H34" stroke="#451A03" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    </span>
  );
}

/** Small glowing dot for compact live indicators. */
export function LiveDot({ className, tone = 'saffron' }: { className?: string; tone?: 'saffron' | 'green' | 'grey' }) {
  const color = tone === 'green' ? 'bg-success' : tone === 'grey' ? 'bg-muted' : 'bg-saffron';
  return <span aria-hidden className={cn('inline-block h-2.5 w-2.5 rounded-full', color, tone !== 'grey' && 'diya-glow', className)} />;
}
