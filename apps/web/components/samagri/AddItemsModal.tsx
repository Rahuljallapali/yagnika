'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { formatINR, localized, SAMAGRI_CATEGORY_ORDER, samagriCategoryLabel, samagriPurchasable, samagriStockHint, type SamagriItem } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { SamagriImage } from '@/components/media/SamagriImage';

function categoryRank(c: string) {
  const i = (SAMAGRI_CATEGORY_ORDER as readonly string[]).indexOf(c);
  return i === -1 ? 99 : i;
}

/** Searchable picker over the whole available catalog, excluding items already in the cart. */
export function AddItemsModal({
  open,
  onClose,
  catalog,
  inCart,
  onAdd,
}: {
  open: boolean;
  onClose: () => void;
  catalog: SamagriItem[];
  inCart: Set<string>;
  onAdd: (item: SamagriItem) => void;
}) {
  const { locale, t, fmt } = useI18n();
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = catalog.filter(
      (i) => (!inCart.has(i.id) || added.has(i.id)) && (!term || `${i.name} ${i.name_hindi ?? ''} ${i.category} ${i.description ?? ''} ${JSON.stringify(i.translations ?? {})}`.toLowerCase().includes(term)),
    );
    const map = new Map<string, SamagriItem[]>();
    for (const i of list) map.set(i.category, [...(map.get(i.category) ?? []), i]);
    // In-stock items first within each category.
    for (const [k, v] of map) map.set(k, [...v].sort((a, b) => Number(samagriPurchasable(b)) - Number(samagriPurchasable(a))));
    return [...map.entries()].sort((a, b) => categoryRank(a[0]) - categoryRank(b[0]));
  }, [catalog, inCart, added, q]);

  function close() {
    setQ('');
    setAdded(new Set());
    onClose();
  }

  return (
    <Modal
      open={open}
      onClose={close}
      title={t.samagri.pickerTitle}
      size="lg"
      footer={
        <button type="button" className="btn-primary" onClick={close}>
          {added.size ? fmt(t.samagri.addedCount, { n: added.size }) : t.common.done}
        </button>
      }
    >
      <div className="relative">
        <label htmlFor="add-items-q" className="sr-only">
          {t.samagri.pickerSearch}
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="add-items-q"
          type="search"
          className="input pl-10"
          placeholder={t.samagri.pickerPlaceholder}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
      </div>
      {groups.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{q ? t.samagri.pickerNoMatch : t.samagri.pickerAllIn}</p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map(([category, items]) => (
            <section key={category} aria-label={samagriCategoryLabel(category, locale)}>
              <h3 className="font-heading text-xs font-bold tracking-widest text-saffron-dark uppercase">{samagriCategoryLabel(category, locale)}</h3>
              <ul className="mt-2 divide-y divide-dashed divide-line rounded-2xl border border-line bg-white/80">
                {items.map((i) => {
                  const done = added.has(i.id);
                  const buyable = samagriPurchasable(i);
                  const left = samagriStockHint(i);
                  const name = localized(i, 'name', locale);
                  return (
                    <li key={i.id} className={cn('flex items-center gap-3 px-3.5 py-2.5', !buyable && 'bg-stone-50/80')}>
                      <SamagriImage item={i} alt="" size={44} className={cn(!buyable && 'opacity-60 grayscale')} />
                      <div className="min-w-0 flex-1">
                        <p className={cn('font-medium', buyable ? 'text-ink' : 'text-muted')}>
                          {name}
                          {locale === 'en'
                            ? i.name_hindi && <span className="ml-1.5 font-deva text-sm text-sandalwood-soft">{i.name_hindi}</span>
                            : name !== i.name && (
                                <span lang="en" className="ml-1.5 text-xs text-muted">
                                  {i.name}
                                </span>
                              )}
                        </p>
                        <p className="text-xs text-muted">
                          {localized(i, 'pack_label', locale)} · {formatINR(i.price)}
                          {left !== null && <span className="ml-1.5 font-semibold text-amber-800">· {fmt(t.stock.onlyLeft, { n: left })}</span>}
                        </p>
                      </div>
                      {buyable ? (
                        <button
                          type="button"
                          className={done ? 'btn-ghost btn-sm text-success' : 'btn-outline btn-sm'}
                          disabled={done}
                          onClick={() => {
                            onAdd(i);
                            setAdded((s) => new Set(s).add(i.id));
                          }}
                          aria-label={`${done ? t.samagri.added : t.samagri.add}: ${name}`}
                        >
                          {done ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                          {done ? t.samagri.added : t.samagri.add}
                        </button>
                      ) : (
                        <span className="badge shrink-0 bg-stone-200 text-muted">{t.stock.outOfStock}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </Modal>
  );
}
