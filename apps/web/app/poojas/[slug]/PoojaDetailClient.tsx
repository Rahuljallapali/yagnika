'use client';

import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, Info } from 'lucide-react';
import { computeQuote, formatDuration, formatINR, type PlatformSettings, type Pooja, type SamagriGroup, type SamagriOption } from '@yagnika/shared';
import { SamagriActions, SamagriChecklist } from '@/components/pooja/SamagriChecklist';
import { SamagriOptionToggle } from '@/components/pooja/SamagriOptionToggle';
import { PriceBreakdown } from '@/components/pooja/PriceBreakdown';
import { Ornament } from '@/components/brand/Ornament';

type PoojaInfo = Pick<Pooja, 'id' | 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'duration_minutes' | 'base_dakshina' | 'samagri_kit_price'>;

export function PoojaDetailClient({
  pooja,
  groups,
  settings,
  initialOption,
  children,
}: {
  pooja: PoojaInfo;
  groups: SamagriGroup[];
  settings: Pick<PlatformSettings, 'platform_fee' | 'advance_percent' | 'min_advance'>;
  initialOption: SamagriOption;
  children: ReactNode;
}) {
  const [option, setOption] = useState<SamagriOption>(initialOption === 'KIT' && pooja.samagri_kit_price > 0 ? 'KIT' : 'SELF');
  const quote = useMemo(() => computeQuote(pooja, option, 'ADVANCE', settings), [pooja, option, settings]);
  const itemCount = groups.reduce((n, g) => n + g.items.length, 0);
  const bookHref = `/user/book/${pooja.slug}?samagri=${option}`;

  return (
    <div className="mt-4 grid gap-8 pb-24 lg:grid-cols-[1fr_340px] lg:pb-0">
      <div>
        {children}

        <Ornament />

        <section aria-labelledby="samagri">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="eyebrow">Samagri</p>
              <h2 id="samagri" className="mt-1 text-xl font-bold">
                Pooja materials · {itemCount} items
              </h2>
            </div>
          </div>
          <div className="mt-4">
            <SamagriOptionToggle value={option} onChange={setOption} kitPrice={pooja.samagri_kit_price} />
          </div>
          <div className="card mt-4 p-4 lg:hidden">
            <PriceBreakdown quote={quote} />
          </div>

          {option === 'KIT' ? (
            <p className="mt-4 flex gap-2 rounded-xl bg-sand/70 px-4 py-3 text-sm text-sandalwood">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
              Panditji will bring every item below. You only need to keep a clean space, a low wooden chowki and drinking water ready.
            </p>
          ) : (
            <SamagriActions pooja={pooja} groups={groups} className="mt-4" />
          )}

          <div className="mt-4">
            <SamagriChecklist pooja={pooja} groups={groups} />
          </div>
        </section>
      </div>

      {/* Desktop price panel */}
      <aside className="hidden lg:block">
        <div className="card-arch sticky top-24 px-5 pt-7 pb-5">
          <p className="eyebrow">Your offering</p>
          <p className="mt-1 font-heading text-lg font-bold">{pooja.name}</p>
          <p className="text-sm text-muted">{formatDuration(pooja.duration_minutes)}</p>
          <PriceBreakdown quote={quote} className="mt-4" />
          <p className="mt-3 text-xs text-muted">
            Pay an advance of {formatINR(quote.advance)} to confirm, or choose to pay after the pooja while booking.
          </p>
          <Link href={bookHref} className="btn-primary mt-5 w-full">
            Book this pooja <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </aside>

      {/* Mobile sticky CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-parchment/95 px-4 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-3">
          <div>
            <p className="text-xs text-muted">Total</p>
            <p className="text-lg font-bold text-vermilion">{formatINR(quote.total)}</p>
          </div>
          <Link href={bookHref} className="btn-primary">
            Book now <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
