'use client';

import { useMemo, useState } from 'react';
import { Check, Plus, Search } from 'lucide-react';
import { formatINR, SAMAGRI_CATEGORY_ORDER, type SamagriItem } from '@yagnika/shared';
import { Modal } from '@/components/ui/Modal';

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
  const [q, setQ] = useState('');
  const [added, setAdded] = useState<Set<string>>(new Set());

  const groups = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = catalog.filter(
      (i) => (!inCart.has(i.id) || added.has(i.id)) && (!t || `${i.name} ${i.name_hindi ?? ''} ${i.category} ${i.description ?? ''}`.toLowerCase().includes(t)),
    );
    const map = new Map<string, SamagriItem[]>();
    for (const i of list) map.set(i.category, [...(map.get(i.category) ?? []), i]);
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
      title="Add more Samagri"
      size="lg"
      footer={
        <button type="button" className="btn-primary" onClick={close}>
          Done{added.size ? ` · ${added.size} added` : ''}
        </button>
      }
    >
      <div className="relative">
        <label htmlFor="add-items-q" className="sr-only">
          Search Samagri
        </label>
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input
          id="add-items-q"
          type="search"
          className="input pl-10"
          placeholder="Search ghee, flowers, havan…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoFocus
        />
      </div>
      {groups.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{q ? 'No items match your search.' : 'Everything we stock is already in your cart.'}</p>
      ) : (
        <div className="mt-4 space-y-5">
          {groups.map(([category, items]) => (
            <section key={category} aria-label={category}>
              <h3 className="font-heading text-xs font-bold tracking-widest text-saffron-dark uppercase">{category}</h3>
              <ul className="mt-2 divide-y divide-dashed divide-line rounded-2xl border border-line bg-white/80">
                {items.map((i) => {
                  const done = added.has(i.id);
                  return (
                    <li key={i.id} className="flex items-center gap-3 px-3.5 py-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink">
                          {i.name}
                          {i.name_hindi && <span className="ml-1.5 font-deva text-sm text-sandalwood-soft">{i.name_hindi}</span>}
                        </p>
                        <p className="text-xs text-muted">
                          {i.pack_label} · {formatINR(i.price)}
                        </p>
                      </div>
                      <button
                        type="button"
                        className={done ? 'btn-ghost btn-sm text-success' : 'btn-outline btn-sm'}
                        disabled={done}
                        onClick={() => {
                          onAdd(i);
                          setAdded((s) => new Set(s).add(i.id));
                        }}
                        aria-label={done ? `${i.name} added` : `Add ${i.name}`}
                      >
                        {done ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
                        {done ? 'Added' : 'Add'}
                      </button>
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
