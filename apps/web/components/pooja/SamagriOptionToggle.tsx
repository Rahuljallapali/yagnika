'use client';

import { PackageCheck, ShoppingBasket } from 'lucide-react';
import { formatINR, type SamagriOption } from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';

export function SamagriOptionToggle({
  value,
  onChange,
  kitPrice,
  kitAvailable = kitPrice > 0,
  name = 'samagri-option',
}: {
  value: SamagriOption;
  onChange: (v: SamagriOption) => void;
  /** Current price of the kit (the devotee's cart subtotal) */
  kitPrice: number;
  /** Whether a kit can be chosen at all (the catalog has items) */
  kitAvailable?: boolean;
  name?: string;
}) {
  const { t, fmt } = useI18n();
  const S = t.samagri;
  const options: { v: SamagriOption; title: string; sub: string; Icon: typeof PackageCheck; disabled?: boolean }[] = [
    { v: 'SELF', title: S.selfOption, sub: S.selfOptionSub, Icon: ShoppingBasket },
    {
      v: 'KIT',
      title: kitPrice > 0 ? fmt(S.kitOptionPrice, { price: formatINR(kitPrice) }) : S.kitOption,
      sub: kitAvailable ? S.kitOptionSub : S.kitUnavailable,
      Icon: PackageCheck,
      disabled: !kitAvailable,
    },
  ];
  return (
    <div role="radiogroup" aria-label={S.arrangement} className="grid gap-3 sm:grid-cols-2">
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
