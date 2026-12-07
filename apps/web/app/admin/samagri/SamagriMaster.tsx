'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { friendlyError, type SamagriItem } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

type Draft = { slug: string; name: string; name_hindi: string; category: string; description: string };

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/\(.*?\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function SamagriMaster({ items, categories }: { items: SamagriItem[]; categories: string[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => (!cat || i.category === cat) && (!t || `${i.name} ${i.name_hindi ?? ''} ${i.slug}`.toLowerCase().includes(t)));
  }, [items, q, cat]);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setError(null);
    if (!/^[a-z0-9-]+$/.test(d.slug)) return setError('Slug may only contain lowercase letters, digits and hyphens.');
    if (d.name.trim().length < 2) return setError('Enter the item name.');
    if (d.category.trim().length < 2) return setError('Choose or enter a category.');
    const row = { slug: d.slug, name: d.name.trim(), name_hindi: d.name_hindi.trim() || null, category: d.category.trim(), description: d.description.trim() || null };
    setBusy('save');
    const { error: err } = editing.id ? await supabase.from('samagri_items').update(row).eq('id', editing.id) : await supabase.from('samagri_items').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'An item with this slug already exists.' : friendlyError(err));
    setEditing(null);
    router.refresh();
  }

  async function remove(i: SamagriItem) {
    if (!window.confirm(`Delete “${i.name}” from the master list?`)) return;
    setBusy(i.id);
    setListError(null);
    const { error: err } = await supabase.from('samagri_items').delete().eq('id', i.id);
    setBusy(null);
    if (err) return setListError(err.code === '23503' ? `“${i.name}” is used in pooja checklists. Remove it from those checklists first.` : friendlyError(err));
    router.refresh();
  }

  return (
    <section aria-labelledby="master-h" className="mt-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="master-h" className="text-xl font-bold">
          Master list ({items.length})
        </h2>
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setEditing({ id: null, draft: { slug: '', name: '', name_hindi: '', category: categories[0] ?? '', description: '' } });
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> New item
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <label htmlFor="sm-q" className="sr-only">
            Search items
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="sm-q" className="input pl-10" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label htmlFor="sm-cat" className="sr-only">
          Category
        </label>
        <select id="sm-cat" className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      {listError && (
        <Alert tone="error" className="mt-3">
          {listError}
        </Alert>
      )}
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Description</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((i) => (
              <tr key={i.id} className="hover:bg-sand/30">
                <td className="px-4 py-2.5">
                  <span className="font-semibold text-sandalwood">{i.name}</span>
                  {i.name_hindi && <span className="ml-1.5 font-deva text-sandalwood-soft">{i.name_hindi}</span>}
                  <span className="block text-xs text-muted">{i.slug}</span>
                </td>
                <td className="px-4 py-2.5 text-xs">{i.category}</td>
                <td className="max-w-64 px-4 py-2.5 text-xs text-sandalwood-soft">{i.description ?? '—'}</td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setError(null);
                        setEditing({ id: i.id, draft: { slug: i.slug, name: i.name, name_hindi: i.name_hindi ?? '', category: i.category, description: i.description ?? '' } });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                    </button>
                    <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(i)} disabled={busy === i.id}>
                      {busy === i.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />}
                      <span className="sr-only">Delete {i.name}</span>
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit samagri item' : 'New samagri item'}>
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div>
              <label htmlFor="si-name" className="label">
                Name
              </label>
              <input
                id="si-name"
                className="input"
                value={editing.draft.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setEditing((ed) => (ed ? { ...ed, draft: { ...ed.draft, name, slug: ed.id || ed.draft.slug !== slugify(ed.draft.name) ? ed.draft.slug : slugify(name) } } : ed));
                }}
              />
            </div>
            <div>
              <label htmlFor="si-slug" className="label">
                Slug
              </label>
              <input id="si-slug" className="input" value={editing.draft.slug} onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, slug: e.target.value } })} />
            </div>
            <div>
              <label htmlFor="si-hi" className="label">
                Name in Hindi
              </label>
              <input id="si-hi" className="input font-deva" value={editing.draft.name_hindi} onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, name_hindi: e.target.value } })} />
            </div>
            <div>
              <label htmlFor="si-cat" className="label">
                Category
              </label>
              <input
                id="si-cat"
                className="input"
                list="si-cats"
                value={editing.draft.category}
                onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, category: e.target.value } })}
              />
              <datalist id="si-cats">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="si-desc" className="label">
                Description
              </label>
              <textarea
                id="si-desc"
                rows={2}
                className="input"
                value={editing.draft.description}
                onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, description: e.target.value } })}
              />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : 'Save item'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
