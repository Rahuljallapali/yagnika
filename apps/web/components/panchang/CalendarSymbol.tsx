import { useId } from 'react';
import { CALENDAR_SYMBOLS, THORANAM_UNIT, type CalendarSymbol, type SymbolShape } from '@yagnika/shared';
import { cn } from '@/lib/utils';

function Shape({ s }: { s: SymbolShape }) {
  const paint = {
    fill: s.fill ?? 'none',
    stroke: s.stroke,
    strokeWidth: s.stroke ? (s.w ?? 1) : undefined,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    opacity: s.o,
  };
  if (s.k === 'path') return <path d={s.d} {...paint} />;
  if (s.k === 'circle') return <circle cx={s.cx} cy={s.cy} r={s.r} {...paint} />;
  return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...paint} />;
}

/** A traditional calendar symbol (full moon, namam, diya, kite …). Decorative unless `title` is given. */
export function SymbolIcon({ symbol, size = 18, title, className }: { symbol: CalendarSymbol; size?: number; title?: string; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={cn('shrink-0', className)}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      {CALENDAR_SYMBOLS[symbol].map((s, i) => (
        <Shape key={i} s={s} />
      ))}
    </svg>
  );
}

/** Mango-leaf and marigold thoranam strung across the top of a month. */
export function Thoranam({ className }: { className?: string }) {
  const id = `thoranam-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg className={cn('block h-[26px] w-full', className)} aria-hidden>
      <defs>
        <pattern id={id} width="28" height="26" patternUnits="userSpaceOnUse">
          <g transform="scale(1.1667 1.1818)">
            {THORANAM_UNIT.map((s, i) => (
              <Shape key={i} s={s} />
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="26" fill={`url(#${id})`} />
    </svg>
  );
}
