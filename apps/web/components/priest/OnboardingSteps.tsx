'use client';

import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';

export function OnboardingSteps({ current }: { current: number }) {
  const { t } = useI18n();
  return (
    <ol className="mt-6 grid grid-cols-4 gap-2" aria-label={t.priestForm.progress}>
      {t.priestForm.steps.map((s, i) => (
        <li key={s} className="flex flex-col items-center text-center" aria-current={i === current ? 'step' : undefined}>
          <span
            className={cn(
              'flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold',
              i < current && 'border-success bg-success text-white',
              i === current && 'diya-glow border-saffron bg-saffron text-white',
              i > current && 'border-line bg-white text-muted',
            )}
          >
            {i < current ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
          </span>
          <span className={cn('mt-1.5 text-[11px] font-semibold sm:text-xs', i === current ? 'text-saffron-dark' : 'text-muted')}>{s}</span>
        </li>
      ))}
    </ol>
  );
}
