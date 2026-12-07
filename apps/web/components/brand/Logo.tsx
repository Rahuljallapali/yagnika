'use client';

import { useId } from 'react';
import { BRAND_NAME, brand, logoMark } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';

/** The Yagnika diya mark, drawn from the shared `logoMark` geometry (identical to mobile). */
export function LogoMark({ size = 40, className, title = brand.name }: { size?: number; className?: string; title?: string | null }) {
  const uid = useId().replace(/:/g, '');
  const halo = `${uid}-halo`;
  const flame = `${uid}-flame`;
  const gold = `${uid}-gold`;
  const m = logoMark;
  return (
    <svg
      viewBox={m.viewBox}
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title ?? undefined}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <radialGradient id={halo} cx="50%" cy="38%" r="55%">
          <stop offset="0" stopColor={m.halo.color} stopOpacity="0.95" />
          <stop offset="1" stopColor={m.halo.color} stopOpacity="0" />
        </radialGradient>
        <linearGradient id={flame} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={m.flameGradient[0]} />
          <stop offset="0.45" stopColor={m.flameGradient[1]} />
          <stop offset="1" stopColor={m.flameGradient[2]} />
        </linearGradient>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.bowlGradient[0]} />
          <stop offset="1" stopColor={m.bowlGradient[1]} />
        </linearGradient>
      </defs>
      <circle cx={m.halo.cx} cy={m.halo.cy} r={m.halo.r} fill={`url(#${halo})`} />
      <circle
        cx={m.ring.cx}
        cy={m.ring.cy}
        r={m.ring.r}
        fill="none"
        stroke={m.ring.stroke}
        strokeWidth={m.ring.strokeWidth}
        strokeDasharray={m.ring.dasharray}
        strokeLinecap="round"
      />
      <path d={m.flame} fill={`url(#${flame})`} />
      <path d={m.flameCore} fill={m.flameCoreColor} />
      <rect x={m.wick.x} y={m.wick.y} width={m.wick.width} height={m.wick.height} rx={m.wick.rx} fill={m.wick.color} />
      <path d={m.bowl} fill={`url(#${gold})`} />
      <path d={m.rim} stroke={m.rimColor} strokeWidth={2.5} strokeLinecap="round" />
      {m.petals.map((p) => (
        <path key={p.d} d={p.d} fill={p.color} />
      ))}
    </svg>
  );
}

export function Logo({ size = 40, className, showTagline = false }: { size?: number; className?: string; showTagline?: boolean }) {
  const { locale, t } = useI18n();
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <LogoMark size={size} title={null} />
      <span className="flex flex-col leading-none">
        <span lang="en" className="font-[family-name:var(--font-cinzel)] text-xl font-bold tracking-[0.18em] text-vermilion">
          {brand.name.toUpperCase()}
        </span>
        {showTagline ? (
          <span className="mt-1 text-[10px] font-semibold tracking-[0.2em] text-gold-deep uppercase">{t.brand.tagline}</span>
        ) : (
          <span className="mt-0.5 font-deva text-xs text-sandalwood-soft">{locale === 'en' ? brand.nameDevanagari : BRAND_NAME[locale]}</span>
        )}
      </span>
      <span className="sr-only">{brand.name}</span>
    </span>
  );
}
