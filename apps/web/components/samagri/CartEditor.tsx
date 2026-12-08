'use client';

import { useMemo, useState } from 'react';
import { Check, PackageX, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { formatINR, SAMAGRI_CATEGORY_ORDER, samagriCategoryLabel, samagriStockHint, type CartLine, type SamagriItem } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { QtyStepper } from '@/components/samagri/QtyStepper';
import { AddItemsModal } from '@/components/samagri/AddItemsModal';
import { SamagriImage } from '@/components/media/SamagriImage';

function categoryRank(c: string) {
  const i = (SAMAGRI_CATEGORY_ORDER as readonly string[]).indexOf(c);
  return i === -1 ? 99 : i;
}

export interface CartEditorProps {
  lines: CartLine[];
  catalog: SamagriItem[];
  customised: boolean;
  onUpdate: (itemId: string, patch: Partial<Pick<CartLine, 'qty' | 'selected'>>) => void;
  onAdd: (item: SamagriItem) => void;
  onRemove: (itemId: string) => void;
  onReset: () => void;
  /** Checklist items that are sold but out of stock right now (shown, not buyable) */
  soldOut?: CartLine[];
  /** Prefix for element ids when several editors could be on one page */
  idPrefix?: string;
}

/**
 * Samagri cart editor: tick/untick, change quantities (capped at stock on hand), add extras from the
 * catalog, reset to the pooja's default. Grouped by Samagri category.
 */
export function CartEditor({ lines, catalog, customised, onUpdate, onAdd, onRemove, onReset, soldOut = [], idPrefix = 'cart' }: CartEditorProps) {
  const { locale, t, fmt } = useI18n();
  const [picker, setPicker] = useState(false);

  const groups = useMemo(() => {
    const map = new Map<string, CartLine[]>();
    for (const l of lines) map.set(l.category, [...(map.get(l.category) ?? []), l]);
    return [...map.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [lines]);
  const byId = useMemo(() => new Map(catalog.map((i) => [i.id, i])), [catalog]);
  const inCart = useMemo(() => new Set(lines.map((l) => l.itemId)), [lines]);
  const unavailable = soldOut.filter((s) => !inCart.has(s.itemId));
  const addable = catalog.some((i) => !inCart.has(i.id));

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" className="btn-outline btn-sm" onClick={() => setPicker(true)} disabled={!addable}>
          <Plus className="h-4 w-4" aria-hidden /> {t.samagri.addMore}
        </button>
        {customised && (
          <button type="button" className="btn-ghost btn-sm" onClick={onReset}>
            <RotateCcw className="h-4 w-4" aria-hidden /> {t.samagri.reset}
          </button>
        )}
      </div>

      {lines.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-sm text-muted">
          {t.samagri.empty}
        </p>
      ) : (
        <div className="mt-4 space-y-6">
          {groups.map(([category, items]) => (
            <fieldset key={category}>
              <legend className="font-heading text-sm font-bold tracking-widest text-saffron-dark uppercase">{samagriCategoryLabel(category, locale)}</legend>
              <ul className="mt-2 divide-y divide-dashed divide-line rounded-2xl border border-line bg-white/80">
                {items.map((l) => {
                  const id = `${idPrefix}-${l.itemId}`;
                  const item = byId.get(l.itemId);
                  const left = item ? samagriStockHint(item) : null;
                  return (
                    <li key={l.itemId} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-3.5 py-3 sm:flex-nowrap', !l.selected && 'bg-stone-50/70')}>
                      <label htmlFor={id} className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                        <input id={id} type="checkbox" className="peer sr-only" checked={l.selected} onChange={(e) => onUpdate(l.itemId, { selected: e.target.checked })} />
                        <span
                          aria-hidden
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 transition peer-focus-visible:ring-2 peer-focus-visible:ring-gold',
                            l.selected ? 'border-saffron bg-saffron text-white' : 'border-gold/70 bg-white',
                          )}
                        >
                          {l.selected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                        </span>
                        <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} alt="" size={44} className={cn(!l.selected && 'opacity-60 grayscale-[40%]')} />
                        <span className="min-w-0">
                          <span className={cn('font-medium', l.selected ? 'text-ink' : 'text-muted')}>{l.name}</span>
                          {locale === 'en' && l.nameHindi && <span className="ml-1.5 font-deva text-sm text-sandalwood-soft">{l.nameHindi}</span>}
                          {l.optional && <span className="badge ml-2 bg-sand text-gold-deep">{t.common.optional}</span>}
                          {!l.fromPooja && <span className="badge ml-2 bg-orange-50 text-saffron-dark">{t.samagri.addedByYou}</span>}
                          {left !== null && <span className="badge ml-2 bg-amber-50 text-amber-800 ring-1 ring-marigold/40">{fmt(t.stock.onlyLeft, { n: left })}</span>}
                          <span className="block text-xs text-muted">
                            {l.packLabel} · {fmt(t.samagri.each, { price: formatINR(l.unitPrice) })}
                            {l.needed && <> · {fmt(t.samagri.needed, { qty: l.needed })}</>}
                          </span>
                        </span>
                      </label>
                      <div className="ml-8 flex items-center gap-3 sm:ml-0">
                        <QtyStepper
                          value={l.qty}
                          max={l.maxQty}
                          onChange={(qty) => onUpdate(l.itemId, { qty, selected: true })}
                          label={fmt(t.samagri.quantity, { name: l.name })}
                          disabled={!l.selected}
                        />
                        <span className={cn('w-20 text-right text-sm font-semibold', l.selected ? 'text-sandalwood' : 'text-muted line-through')}>
                          {formatINR(l.unitPrice * l.qty)}
                        </span>
                        {!l.fromPooja ? (
                          <button type="button" className="btn-ghost btn-sm !px-2 text-danger" onClick={() => onRemove(l.itemId)} aria-label={fmt(t.samagri.remove, { name: l.name })}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </button>
                        ) : (
                          <span className="w-8" aria-hidden />
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </fieldset>
          ))}
        </div>
      )}

      {unavailable.length > 0 && (
        <section className="mt-6" aria-labelledby={`${idPrefix}-soldout`}>
          <h3 id={`${idPrefix}-soldout`} className="flex items-center gap-2 font-heading text-sm font-bold tracking-widest text-muted uppercase">
            <PackageX className="h-4 w-4" aria-hidden /> {t.stock.soldOutTitle}
          </h3>
          <p className="mt-1 text-xs text-muted">{t.stock.soldOutText}</p>
          <ul className="mt-2 divide-y divide-dashed divide-line rounded-2xl border border-dashed border-stone-300 bg-stone-50/80">
            {unavailable.map((l) => (
              <li key={l.itemId} className="flex items-center gap-3 px-3.5 py-2.5">
                <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} alt="" size={40} className="opacity-60 grayscale" />
                <span className="min-w-0 flex-1">
                  <span className="font-medium text-muted">{l.name}</span>
                  <span className="block text-xs text-muted">
                    {l.packLabel}
                    {l.needed && <> · {fmt(t.samagri.needed, { qty: l.needed })}</>}
                  </span>
                </span>
                <span className="badge shrink-0 bg-stone-200 text-muted">{t.stock.outOfStock}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AddItemsModal open={picker} onClose={() => setPicker(false)} catalog={catalog} inCart={inCart} onAdd={(item) => onAdd(item)} />
    </div>
  );
}

/** Compact read-only list of the ticked lines (wizard review, summaries). */
export function CartLinesSummary({ lines, className }: { lines: CartLine[]; className?: string }) {
  const { t } = useI18n();
  const chosen = lines.filter((l) => l.selected);
  if (chosen.length === 0) return <p className={cn('text-sm text-muted', className)}>{t.samagri.noneSelected}</p>;
  return (
    <ul className={cn('divide-y divide-dashed divide-line text-sm', className)}>
      {chosen.map((l) => (
        <li key={l.itemId} className="flex items-center justify-between gap-3 py-1.5">
          <span className="flex min-w-0 items-center gap-2">
            <SamagriImage item={{ slug: l.slug, category: l.category, image_url: l.imageUrl }} alt="" size={28} className="!rounded-lg" />
            <span className="min-w-0">
              {l.name} <span className="text-xs text-muted">· {l.packLabel}</span>
            </span>
          </span>
          <span className="shrink-0 text-sandalwood-soft">
            × {l.qty} <span className="ml-2 font-semibold text-sandalwood">{formatINR(l.unitPrice * l.qty)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
