'use client';

import { Minus, Plus } from 'lucide-react';
import { CART_MAX_QTY } from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';

/** 1–99 quantity stepper with an editable number in the middle. */
export function QtyStepper({
  value,
  onChange,
  label,
  disabled,
  className,
}: {
  value: number;
  onChange: (qty: number) => void;
  label: string;
  disabled?: boolean;
  className?: string;
}) {
  const { t, fmt } = useI18n();
  const set = (n: number) => onChange(Math.max(1, Math.min(CART_MAX_QTY, Math.round(n) || 1)));
  return (
    <div className={cn('inline-flex items-center rounded-full border border-line bg-white', disabled && 'opacity-50', className)} role="group" aria-label={label}>
      <button
        type="button"
        className="flex h-8 w-8 items-center justify-center rounded-full text-sandalwood hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
        onClick={() => set(value - 1)}
        disabled={disabled || value <= 1}
        aria-label={fmt(t.samagri.decrease, { label })}
      >
        <Minus className="h-3.5 w-3.5" aria-hidden />
      </button>
      <input
        type="text"
        inputMode="numeric"
        className="w-8 bg-transparent text-center text-sm font-semibold text-sandalwood focus:outline-none"
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => {
          const digits = e.target.value.replace(/\D/g, '');
          if (digits) set(Number(digits));
        }}
      />
      <button
        type="button"
        className="flex h-8 w-8 items-center justify-center rounded-full text-sandalwood hover:bg-sand disabled:cursor-not-allowed disabled:opacity-40"
        onClick={() => set(value + 1)}
        disabled={disabled || value >= CART_MAX_QTY}
        aria-label={fmt(t.samagri.increase, { label })}
      >
        <Plus className="h-3.5 w-3.5" aria-hidden />
      </button>
    </div>
  );
}
