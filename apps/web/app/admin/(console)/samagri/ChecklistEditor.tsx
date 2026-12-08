'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { formatINR, friendlyError, type Pooja, type PoojaSamagri, type SamagriItem } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';

type Row = PoojaSamagri & { samagri_items: SamagriItem };
type Edits = Record<string, { quantity: string; default_qty: string; is_optional: boolean; note: string; sort_order: string }>;

export function ChecklistEditor({
  poojas,
  items,
  initialPoojaId,
}: {
  poojas: Pick<Pooja, 'id' | 'slug' | 'name' | 'is_active'>[];
  items: SamagriItem[];
  initialPoojaId: string | null;
}) {
  const supabase = createClient();
  const router = useRouter();
  const pathname = usePathname();
  const [poojaId, setPoojaId] = useState<string | null>(initialPoojaId);
  // Loaded rows are tagged with their pooja so a switch shows the loader instead of stale rows.
  const [loaded, setLoaded] = useState<{ poojaId: string; rows: Row[] } | null>(null);
  const rows = loaded && loaded.poojaId === poojaId ? loaded.rows : null;
  const [edits, setEdits] = useState<Edits>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [add, setAdd] = useState({ itemId: '', quantity: '', default_qty: '1', is_optional: false, note: '' });

  const fetchRows = useCallback(
    (id: string) => supabase.from('pooja_samagri_map').select('*, samagri_items(*)').eq('pooja_id', id).order('sort_order'),
    [supabase],
  );

  const apply = useCallback((id: string, data: unknown, err: { message: string } | null) => {
    if (err) setError(friendlyError(err));
    setLoaded({ poojaId: id, rows: err ? [] : ((data ?? []) as Row[]).filter((r) => r.samagri_items) });
    setEdits({});
  }, []);

  /** Reload after a mutation. */
  const load = useCallback(
    async (id: string) => {
      const { data, error: err } = await fetchRows(id);
      apply(id, data, err);
    },
    [fetchRows, apply],
  );

  useEffect(() => {
    if (!poojaId) return;
    let cancelled = false;
    fetchRows(poojaId).then(({ data, error: err }) => {
      if (!cancelled) apply(poojaId, data, err);
    });
    return () => {
      cancelled = true;
    };
  }, [poojaId, fetchRows, apply]);

  function choosePooja(id: string) {
    setPoojaId(id);
    setError(null);
    router.replace(`${pathname}?pooja=${id}`, { scroll: false });
  }

  const used = useMemo(() => new Set((rows ?? []).map((r) => r.samagri_item_id)), [rows]);
  const available = useMemo(() => items.filter((i) => !used.has(i.id)), [items, used]);

  const editOf = (r: Row) =>
    edits[r.samagri_item_id] ?? { quantity: r.quantity, default_qty: String(r.default_qty), is_optional: r.is_optional, note: r.note ?? '', sort_order: String(r.sort_order) };
  const isDirty = (r: Row) => {
    const e = edits[r.samagri_item_id];
    return (
      !!e &&
      (e.quantity !== r.quantity || e.default_qty !== String(r.default_qty) || e.is_optional !== r.is_optional || e.note !== (r.note ?? '') || e.sort_order !== String(r.sort_order))
    );
  };
  const setEdit = (r: Row, patch: Partial<Edits[string]>) => setEdits((all) => ({ ...all, [r.samagri_item_id]: { ...editOf(r), ...patch } }));

  async function saveRow(r: Row) {
    if (!poojaId) return;
    const e = editOf(r);
    const sort = Number(e.sort_order);
    const packs = Number(e.default_qty);
    if (!Number.isInteger(packs) || packs < 1 || packs > 99) return setError('Packs must be between 1 and 99.');
    if (!e.quantity.trim()) return setError('Quantity is required.');
    if (!Number.isInteger(sort)) return setError('Order must be a whole number.');
    setBusy(r.samagri_item_id);
    setError(null);
    const { error: err } = await supabase
      .from('pooja_samagri_map')
      .update({ quantity: e.quantity.trim(), default_qty: packs, is_optional: e.is_optional, note: e.note.trim() || null, sort_order: sort })
      .eq('pooja_id', poojaId)
      .eq('samagri_item_id', r.samagri_item_id);
    setBusy(null);
    if (err) return setError(friendlyError(err));
    await load(poojaId);
  }

  async function removeRow(r: Row) {
    if (!poojaId || !window.confirm(`Remove “${r.samagri_items.name}” from this checklist?`)) return;
    setBusy(r.samagri_item_id);
    setError(null);
    const { error: err } = await supabase.from('pooja_samagri_map').delete().eq('pooja_id', poojaId).eq('samagri_item_id', r.samagri_item_id);
    setBusy(null);
    if (err) return setError(friendlyError(err));
    await load(poojaId);
  }

  async function move(index: number, dir: -1 | 1) {
    if (!poojaId || !rows) return;
    const a = rows[index];
    const b = rows[index + dir];
    if (!a || !b) return;
    setBusy(a.samagri_item_id);
    setError(null);
    // Re-number densely so swaps are stable even when sort orders collide.
    const reordered = [...rows];
    reordered[index] = b;
    reordered[index + dir] = a;
    const updates = reordered
      .map((r, i) => ({ r, order: (i + 1) * 10 }))
      .filter(({ r, order }) => r.sort_order !== order)
      .map(({ r, order }) => supabase.from('pooja_samagri_map').update({ sort_order: order }).eq('pooja_id', poojaId).eq('samagri_item_id', r.samagri_item_id));
    const results = await Promise.all(updates);
    setBusy(null);
    const failed = results.find((x) => x.error);
    if (failed?.error) setError(friendlyError(failed.error));
    await load(poojaId);
  }

  async function addRow(e: FormEvent) {
    e.preventDefault();
    if (!poojaId) return;
    if (!add.itemId) return setError('Choose an item to add.');
    if (!add.quantity.trim()) return setError('Enter the quantity, e.g. “250 g” or “5 nos”.');
    const packs = Number(add.default_qty);
    if (!Number.isInteger(packs) || packs < 1 || packs > 99) return setError('Packs must be between 1 and 99.');
    setBusy('add');
    setError(null);
    const maxOrder = Math.max(0, ...(rows ?? []).map((r) => r.sort_order));
    const { error: err } = await supabase.from('pooja_samagri_map').insert({
      pooja_id: poojaId,
      samagri_item_id: add.itemId,
      quantity: add.quantity.trim(),
      default_qty: packs,
      is_optional: add.is_optional,
      note: add.note.trim() || null,
      sort_order: maxOrder + 10,
    });
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'That item is already on this checklist.' : friendlyError(err));
    setAdd({ itemId: '', quantity: '', default_qty: '1', is_optional: false, note: '' });
    await load(poojaId);
  }

  if (poojas.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title="No poojas yet">Create a pooja first, then build its Samagri checklist here.</EmptyState>
      </div>
    );
  }

  return (
    <section aria-labelledby="cl-h" className="mt-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="cl-h" className="text-xl font-bold">
          Pooja checklist
        </h2>
        <div className="w-full sm:w-72">
          <label htmlFor="cl-pooja" className="label">
            Pooja
          </label>
          <select id="cl-pooja" className="input" value={poojaId ?? ''} onChange={(e) => choosePooja(e.target.value)}>
            {poojas.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.is_active ? '' : ' (inactive)'}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="mt-2 text-sm text-sandalwood-soft">
        <strong>Needed</strong> is what the devotee’s checklist shows; <strong>Packs</strong> is the default cart quantity. The pooja’s kit price is
        automatic: required, available items × packs
        {rows && (
          <>
            {' '}
            — currently{' '}
            <strong className="text-vermilion">
              {formatINR(rows.filter((r) => !r.is_optional && r.samagri_items.is_available && r.samagri_items.price > 0).reduce((n, r) => n + r.samagri_items.price * r.default_qty, 0))}
            </strong>
          </>
        )}
        .
      </p>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="w-20 px-3 py-3">Order</th>
              <th className="px-3 py-3">Item</th>
              <th className="w-36 px-3 py-3">Needed</th>
              <th className="w-24 px-3 py-3">Packs</th>
              <th className="w-24 px-3 py-3">Optional</th>
              <th className="px-3 py-3">Note</th>
              <th className="w-44 px-3 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows === null && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-muted">
                  <Spinner label="Loading checklist…" />
                </td>
              </tr>
            )}
            {rows?.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-muted">
                  This pooja has no Samagri yet. Add items below.
                </td>
              </tr>
            )}
            {rows?.map((r, i) => {
              const e = editOf(r);
              const dirty = isDirty(r);
              return (
                <tr key={r.samagri_item_id} className={cn(dirty && 'bg-orange-50/60')}>
                  <td className="px-3 py-2">
                    <input
                      aria-label={`Order of ${r.samagri_items.name}`}
                      className="input !px-2 !py-1.5 text-center"
                      inputMode="numeric"
                      value={e.sort_order}
                      onChange={(ev) => setEdit(r, { sort_order: ev.target.value.replace(/[^\d-]/g, '') })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <span className="font-semibold text-sandalwood">{r.samagri_items.name}</span>
                    <span className="block text-xs text-muted">
                      {r.samagri_items.category} · {r.samagri_items.pack_label}
                      {r.samagri_items.price > 0 ? ` · ${formatINR(r.samagri_items.price)}` : ' · not priced'}
                      {!r.samagri_items.is_available && ' · unavailable'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      aria-label={`Quantity of ${r.samagri_items.name}`}
                      className="input !px-2 !py-1.5"
                      value={e.quantity}
                      onChange={(ev) => setEdit(r, { quantity: ev.target.value })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      aria-label={`Packs of ${r.samagri_items.name} in the default kit`}
                      className="input !px-2 !py-1.5 text-center"
                      inputMode="numeric"
                      value={e.default_qty}
                      onChange={(ev) => setEdit(r, { default_qty: ev.target.value.replace(/D/g, '').slice(0, 2) })}
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      aria-label={`${r.samagri_items.name} is optional`}
                      className="h-4 w-4 accent-saffron"
                      checked={e.is_optional}
                      onChange={(ev) => setEdit(r, { is_optional: ev.target.checked })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input aria-label={`Note for ${r.samagri_items.name}`} className="input !px-2 !py-1.5" value={e.note} onChange={(ev) => setEdit(r, { note: ev.target.value })} />
                  </td>
                  <td className="px-3 py-2">
                    <div className="flex justify-end gap-1">
                      <button type="button" className="btn-ghost btn-sm !px-2" onClick={() => move(i, -1)} disabled={i === 0 || busy !== null} aria-label="Move up">
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost btn-sm !px-2"
                        onClick={() => move(i, 1)}
                        disabled={i === (rows?.length ?? 0) - 1 || busy !== null}
                        aria-label="Move down"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                      <button type="button" className="btn-primary btn-sm !px-2" onClick={() => saveRow(r)} disabled={!dirty || busy !== null} aria-label="Save row">
                        {busy === r.samagri_item_id ? <Spinner /> : <Save className="h-3.5 w-3.5" />}
                      </button>
                      <button type="button" className="btn-ghost btn-sm !px-2 text-danger" onClick={() => removeRow(r)} disabled={busy !== null} aria-label={`Remove ${r.samagri_items.name}`}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <form onSubmit={addRow} className="surface mt-4 grid gap-3 p-4 sm:grid-cols-[2fr_1fr_80px_auto_2fr_auto] sm:items-end">
        <div>
          <label htmlFor="cl-item" className="label">
            Add item
          </label>
          <select id="cl-item" className="input" value={add.itemId} onChange={(e) => setAdd({ ...add, itemId: e.target.value })}>
            <option value="">Choose…</option>
            {[...new Set(available.map((i) => i.category))].map((cat) => (
              <optgroup key={cat} label={cat}>
                {available
                  .filter((i) => i.category === cat)
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="cl-qty" className="label">
            Quantity
          </label>
          <input id="cl-qty" className="input" placeholder="e.g. 250 g" value={add.quantity} onChange={(e) => setAdd({ ...add, quantity: e.target.value })} />
        </div>
        <div>
          <label htmlFor="cl-packs" className="label">
            Packs
          </label>
          <input
            id="cl-packs"
            className="input"
            inputMode="numeric"
            value={add.default_qty}
            onChange={(e) => setAdd({ ...add, default_qty: e.target.value.replace(/D/g, '').slice(0, 2) })}
          />
        </div>
        <label className="flex items-center gap-2 pb-3 text-sm font-semibold text-sandalwood">
          <input type="checkbox" className="h-4 w-4 accent-saffron" checked={add.is_optional} onChange={(e) => setAdd({ ...add, is_optional: e.target.checked })} />
          Optional
        </label>
        <div>
          <label htmlFor="cl-note" className="label">
            Note
          </label>
          <input id="cl-note" className="input" value={add.note} onChange={(e) => setAdd({ ...add, note: e.target.value })} />
        </div>
        <button type="submit" className="btn-primary" disabled={busy !== null || !poojaId}>
          {busy === 'add' ? <Spinner /> : <Plus className="h-4 w-4" aria-hidden />} Add
        </button>
      </form>
    </section>
  );
}
