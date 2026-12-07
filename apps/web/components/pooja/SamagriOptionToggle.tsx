'use client';

import { PackageCheck, ShoppingBasket } from 'lucide-react';
import { formatINR, type SamagriOption } from '@yagnika/shared';
import { cn } from '@/lib/utils';

export function SamagriOptionToggle({
  value,
  onChange,
  kitPrice,
  name = 'samagri-option',
}: {
  value: SamagriOption;
  onChange: (v: SamagriOption) => void;
  kitPrice: number;
  name?: string;
}) {
  const kitAvailable = kitPrice > 0;
  const options: { v: SamagriOption; title: string; sub: string; Icon: typeof PackageCheck; disabled?: boolean }[] = [
    { v: 'SELF', title: 'I will arrange Samagri myself', sub: 'Use the checklist below — share it or print it as a PDF.', Icon: ShoppingBasket },
    {
      v: 'KIT',
      title: `Pandit brings full Samagri Kit${kitAvailable ? ` (+${formatINR(kitPrice)})` : ''}`,
      sub: kitAvailable ? 'Every item on the list, fresh and complete — nothing for you to source.' : 'A kit is not offered for this pooja.',
      Icon: PackageCheck,
      disabled: !kitAvailable,
    },
  ];
  return (
    <div role="radiogroup" aria-label="Samagri arrangement" className="grid gap-3 sm:grid-cols-2">
      {options.map(({ v, title, sub, Icon, disabled }) => {
        const selected = value === v;
        return (
          <label
            key={v}
            className={cn(
              'flex cursor-pointer gap-3 rounded-2xl border-2 bg-white/80 p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold',
              selected ? 'border-saffron bg-orange-50/60' : 'border-line hover:border-gold',
              disabled && 'cursor-not-allowed opacity-50',
            )}
          >
            <input type="radio" name={name} value={v} checked={selected} disabled={disabled} onChange={() => onChange(v)} className="sr-only" />
            <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-full', selected ? 'bg-saffron text-white' : 'bg-sand text-saffron')}>
              <Icon className="h-5 w-5" aria-hidden />
            </span>
            <span>
              <span className="block font-semibold text-sandalwood">{title}</span>
              <span className="block text-sm text-sandalwood-soft">{sub}</span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
