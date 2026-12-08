'use client';

import type { Ref } from 'react';
import { cn } from '@/lib/utils';

/**
 * 6-digit authenticator code: numeric keypad on phones, one-time-code autofill, and pasting
 * "123 456" or "123-456" just works. Calls onComplete once all six digits are present.
 */
export function CodeField({
  id,
  value,
  onChange,
  onComplete,
  disabled,
  invalid,
  autoFocus,
  ref,
  describedBy,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  ref?: Ref<HTMLInputElement>;
  describedBy?: string;
}) {
  return (
    <input
      ref={ref}
      id={id}
      className={cn('input text-center font-mono text-2xl tracking-[0.5em]', invalid && 'border-danger')}
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={14}
      placeholder="••••••"
      autoFocus={autoFocus}
      // read-only (not disabled) while checking, so focus can go straight back after a wrong code
      readOnly={disabled}
      aria-busy={disabled || undefined}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      value={value}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
        onChange(digits);
        if (digits.length === 6 && digits !== value) onComplete?.(digits);
      }}
    />
  );
}
