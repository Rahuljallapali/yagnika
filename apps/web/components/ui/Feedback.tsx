'use client';

import type { ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info, Star } from 'lucide-react';
import { Diya } from '@/components/brand/Diya';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';

/**
 * Busy indicator for buttons and inline waits: a tiny diya being lit. It sits on a light disc so it
 * stays visible on saffron buttons as well as on white.
 */
export function Spinner({ className, label }: { className?: string; label?: string }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-2" role="status">
      <span className={cn('inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/90 ring-1 ring-gold/40', className)} aria-hidden>
        <Diya size={16} igniting />
      </span>
      {label ? <span>{label}</span> : <span className="sr-only">{t.common.loading}</span>}
    </span>
  );
}

export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const styles = {
    info: 'border-gold/50 bg-sand/70 text-sandalwood',
    success: 'border-success/30 bg-green-50 text-green-900',
    warning: 'border-marigold/40 bg-amber-50 text-amber-900',
    error: 'border-danger/30 bg-red-50 text-red-900',
  }[tone];
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertTriangle;
  return (
    <div className={cn('flex gap-3 rounded-xl border px-4 py-3 text-sm', styles, className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5')}>{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="card-arch mx-auto flex max-w-lg flex-col items-center px-6 py-10 text-center">
      <span className="font-deva text-4xl text-gold" aria-hidden>
        ॐ
      </span>
      <h3 className="mt-3 text-lg font-bold">{title}</h3>
      {children && <div className="mt-2 text-sm text-sandalwood-soft">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Stars({ value, size = 'sm', className }: { value: number; size?: 'sm' | 'md'; className?: string }) {
  const { t, fmt } = useI18n();
  const s = size === 'md' ? 'h-5 w-5' : 'h-3.5 w-3.5';
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={fmt(t.priestCard.outOf5, { n: value.toFixed(1) })}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} aria-hidden className={cn(s, i <= Math.round(value) ? 'fill-gold text-gold' : 'text-line')} />
      ))}
    </span>
  );
}

export function StatusBadge({ tone, children }: { tone: 'waiting' | 'active' | 'live' | 'done' | 'cancelled' | 'neutral'; children: ReactNode }) {
  const styles = {
    waiting: 'bg-sand text-gold-deep ring-1 ring-gold/40',
    active: 'bg-orange-50 text-saffron-dark ring-1 ring-saffron/30',
    live: 'bg-saffron text-white',
    done: 'bg-green-50 text-success ring-1 ring-success/30',
    cancelled: 'bg-stone-100 text-muted ring-1 ring-stone-300',
    neutral: 'bg-white text-sandalwood-soft ring-1 ring-line',
  }[tone];
  return <span className={cn('badge', styles)}>{children}</span>;
}
