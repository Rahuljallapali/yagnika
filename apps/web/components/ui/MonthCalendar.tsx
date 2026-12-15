'use client';

import { useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { monthGrid, shiftMonth, type Locale } from '@yagnika/shared';
import { dayShortL, monthNameL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

/**
 * Month calendar (Sunday-first) for picking a date. Dates outside [min, max] are disabled.
 * `renderDay` can add a small line under the day number (e.g. a tithi); `dayTone` colours a day.
 */
export function MonthCalendar({
  value,
  onChange,
  min,
  max,
  locale,
  labels,
  renderDay,
  dayTone,
  className,
  view: viewProp,
  onViewChange,
}: {
  /** Selected YYYY-MM-DD (null = none) */
  value: string | null;
  onChange: (iso: string) => void;
  /** Earliest / latest selectable YYYY-MM-DD */
  min?: string;
  max?: string;
  locale: Locale;
  labels: { prev: string; next: string; calendar: string };
  renderDay?: (iso: string) => ReactNode;
  dayTone?: (iso: string) => 'festival' | 'muted' | null;
  className?: string;
  /** Controlled visible month (optional) */
  view?: { year: number; month: number };
  onViewChange?: (v: { year: number; month: number }) => void;
}) {
  const start = value ?? min ?? new Date().toISOString().slice(0, 10);
  const [ownView, setOwnView] = useState(() => shiftMonth(start, 0));
  const view = viewProp ?? ownView;
  const setView = (f: (v: { year: number; month: number }) => { year: number; month: number }) => {
    const next = f(view);
    setOwnView(next);
    onViewChange?.(next);
  };
  const ym = (v: { year: number; month: number }) => v.year * 12 + v.month;
  const minView = min ? shiftMonth(min, 0) : null;
  const maxView = max ? shiftMonth(max, 0) : null;
  const canPrev = !minView || ym(view) > ym(minView);
  const canNext = !maxView || ym(view) < ym(maxView);
  const go = (delta: number) => setView((v) => shiftMonth(`${v.year}-${String(v.month).padStart(2, '0')}-01`, delta));
  const weeks = monthGrid(view.year, view.month);

  return (
    <div className={cn('surface p-3 sm:p-4', className)}>
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => go(-1)} disabled={!canPrev} className="btn-ghost h-9 w-9 justify-center p-0 disabled:opacity-30" aria-label={labels.prev}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </button>
        <p className="font-heading text-lg font-bold text-sandalwood" aria-live="polite">
          {monthNameL(view.month - 1, locale)} {view.year}
        </p>
        <button type="button" onClick={() => go(1)} disabled={!canNext} className="btn-ghost h-9 w-9 justify-center p-0 disabled:opacity-30" aria-label={labels.next}>
          <ChevronRight className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <table className="mt-2 w-full table-fixed border-separate border-spacing-1" role="grid" aria-label={labels.calendar}>
        <thead>
          <tr>
            {[0, 1, 2, 3, 4, 5, 6].map((d) => (
              <th key={d} scope="col" className={cn('pb-1 text-center text-xs font-semibold', d === 0 ? 'text-danger' : 'text-gold-deep')}>
                {dayShortL(d, locale)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, w) => (
            <tr key={w}>
              {week.map((iso, i) => {
                if (!iso) return <td key={i} />;
                const disabled = (!!min && iso < min) || (!!max && iso > max);
                const selected = iso === value;
                const tone = dayTone?.(iso);
                return (
                  <td key={iso} className="p-0">
                    <button
                      type="button"
                      disabled={disabled}
                      aria-pressed={selected}
                      aria-label={iso}
                      onClick={() => onChange(iso)}
                      className={cn(
                        'flex min-h-11 w-full flex-col items-center justify-center rounded-xl border px-0.5 py-1 text-center transition',
                        selected && 'border-saffron bg-saffron text-white shadow-md',
                        !selected && !disabled && 'border-line bg-white/80 text-sandalwood hover:border-gold',
                        !selected && !disabled && tone === 'festival' && 'border-gold bg-amber-50',
                        disabled && 'cursor-not-allowed border-transparent text-stone-300',
                      )}
                    >
                      <span className={cn('text-base leading-tight font-bold', !selected && !disabled && i === 0 && 'text-danger')}>{Number(iso.slice(8))}</span>
                      {renderDay && !disabled && <span className={cn('block w-full truncate text-[10px] leading-tight', selected ? 'text-white/90' : 'text-sandalwood-soft')}>{renderDay(iso)}</span>}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
