'use client';

import { useState } from 'react';
import { BadgePercent, Check, Copy, Sparkles } from 'lucide-react';
import { formatINR, localized, type Offer } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

export type PublicOffer = Pick<
  Offer,
  | 'id'
  | 'code'
  | 'title'
  | 'description'
  | 'translations'
  | 'discount_type'
  | 'discount_value'
  | 'max_discount'
  | 'scope'
  | 'pooja_ids'
  | 'item_ids'
  | 'min_order_amount'
  | 'first_order_only'
  | 'auto_apply'
  | 'is_public'
  | 'is_active'
  | 'starts_at'
  | 'ends_at'
  | 'usage_limit'
>;

/** "Offers for you": live public offers with their code (copy, or apply straight into a checkout). */
export function OfferCards({
  offers,
  onApply,
  appliedCode,
  compact,
  className,
  heading = true,
}: {
  offers: PublicOffer[];
  /** In a checkout: apply the code directly instead of copying it */
  onApply?: (code: string) => void;
  appliedCode?: string | null;
  compact?: boolean;
  className?: string;
  heading?: boolean;
}) {
  const { locale, t, fmt } = useI18n();
  const O = t.offers;
  const [copied, setCopied] = useState<string | null>(null);
  if (offers.length === 0) return null;

  async function copy(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied((c) => (c === code ? null : c)), 1800);
    } catch {
      // clipboard blocked — the code is visible to type by hand
    }
  }

  const terms = (o: PublicOffer) => {
    const parts = [o.scope === 'BOOKING' ? O.onBookings : o.scope === 'SAMAGRI' ? O.onSamagri : O.onAnything];
    if (o.pooja_ids.length) parts.push(O.selectedPoojas);
    if (o.item_ids.length) parts.push(O.selectedItems);
    if (o.discount_type === 'PERCENT' && o.max_discount) parts.push(fmt(O.upTo, { amount: formatINR(o.max_discount) }));
    if (o.min_order_amount > 0) parts.push(fmt(O.minOrder, { amount: formatINR(o.min_order_amount) }));
    if (o.first_order_only) parts.push(O.firstOnly);
    if (o.ends_at) parts.push(fmt(O.validTill, { date: formatDateL(o.ends_at, locale) }));
    return parts.join(' · ');
  };

  return (
    <section aria-label={O.title} className={className}>
      {heading && (
        <h2 className="flex items-center gap-2 font-heading text-sm font-bold tracking-widest text-saffron-dark uppercase">
          <Sparkles className="h-4 w-4" aria-hidden /> {O.title}
        </h2>
      )}
      <ul className={cn('mt-3 grid gap-3', compact ? 'grid-cols-1' : 'sm:grid-cols-2 lg:grid-cols-3')}>
        {offers.map((o) => {
          const title = localized(o, 'title', locale);
          const description = localized(o, 'description', locale);
          const value = o.discount_type === 'PERCENT' ? fmt(O.percentOff, { n: o.discount_value }) : fmt(O.flatOff, { amount: formatINR(o.discount_value) });
          const applied = !!appliedCode && appliedCode === o.code;
          return (
            <li key={o.id} className="relative flex gap-3 overflow-hidden rounded-2xl border border-gold/60 bg-linear-to-br from-sand via-white to-orange-50 p-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-saffron to-vermilion text-white shadow">
                <BadgePercent className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-heading text-lg leading-tight font-bold text-vermilion">{value}</p>
                <p className="mt-0.5 font-semibold text-sandalwood">{title}</p>
                {description && !compact && <p className="mt-0.5 text-xs text-sandalwood-soft">{description}</p>}
                <p className="mt-1 text-[11px] text-muted">{terms(o)}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {o.code ? (
                    <>
                      <span className="rounded-lg border border-dashed border-saffron bg-white px-2 py-0.5 font-mono text-sm font-bold tracking-wider text-saffron-dark">{o.code}</span>
                      {onApply ? (
                        <button type="button" className="btn-outline btn-sm !min-h-8" onClick={() => onApply(o.code!)} disabled={applied}>
                          {applied ? <Check className="h-3.5 w-3.5" aria-hidden /> : null} {applied ? t.samagri.added : O.apply}
                        </button>
                      ) : (
                        <button type="button" className="btn-ghost btn-sm !min-h-8 !px-2" onClick={() => copy(o.code!)} aria-label={fmt(O.copy, { code: o.code })}>
                          {copied === o.code ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
                          <span className="text-xs">{copied === o.code ? O.copied : O.useCode}</span>
                        </button>
                      )}
                    </>
                  ) : null}
                  {o.auto_apply && <span className="badge bg-green-50 text-success ring-1 ring-success/30">{O.automatic}</span>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
