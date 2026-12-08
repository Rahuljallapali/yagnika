'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { friendlyError, type Pooja, type PoojaCategory } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

import {
  CoverageBadges,
  fromTranslationDraft,
  toTranslationDraft,
  TranslationFields,
  type TranslationDraft,
  type TranslationFieldSpec,
} from '../TranslationFields';

const CATEGORY_TR_FIELDS: TranslationFieldSpec[] = [
  { key: 'name', label: 'Name' },
  { key: 'description', label: 'Description', multiline: true },
];

type Draft = { slug: string; name: string; description: string; sort_order: string; tr: TranslationDraft };

export function CategoryAdmin({ categories, poojas }: { categories: PoojaCategory[]; poojas: Pooja[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const usage = new Map<string, number>();
  for (const p of poojas) usage.set(p.category_id, (usage.get(p.category_id) ?? 0) + 1);

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setError(null);
    if (!/^[a-z0-9-]+$/.test(d.slug)) return setError('Slug may only contain lowercase letters, digits and hyphens.');
    if (d.name.trim().length < 2) return setError('Enter the category name.');
    const sort = Number(d.sort_order || 0);
    if (!Number.isInteger(sort)) return setError('Sort order must be a whole number.');
    const row = {
      slug: d.slug,
      name: d.name.trim(),
      description: d.description.trim() || null,
      sort_order: sort,
      translations: fromTranslationDraft(editing.id ? categories.find((c) => c.id === editing.id)?.translations : null, d.tr, CATEGORY_TR_FIELDS),
    };
    setBusy('save');
    const { error: err } = editing.id ? await supabase.from('pooja_categories').update(row).eq('id', editing.id) : await supabase.from('pooja_categories').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'A category with this slug already exists.' : friendlyError(err));
    setEditing(null);
    router.refresh();
  }

  async function remove(c: PoojaCategory) {
    if (!window.confirm(`Delete the category “${c.name}”?`)) return;
    setBusy(c.id);
    setListError(null);
    const { error: err } = await supabase.from('pooja_categories').delete().eq('id', c.id);
    setBusy(null);
    if (err)
      return setListError(
        err.code === '23503' ? `“${c.name}” still has poojas (including inactive ones). Move them to another category first, then delete it.` : friendlyError(err),
      );
    router.refresh();
  }

  return (
    <section aria-labelledby="cat-h" className="mt-12">
      <div className="flex items-center justify-between gap-3">
        <h2 id="cat-h" className="text-xl font-bold">
          Categories ({categories.length})
        </h2>
        <button type="button" className="btn-outline btn-sm" onClick={() => setEditing({ id: null, draft: { slug: '', name: '', description: '', sort_order: String(categories.length + 1), tr: toTranslationDraft(null, CATEGORY_TR_FIELDS) } })}>
          <Plus className="h-4 w-4" aria-hidden /> New category
        </button>
      </div>
      {listError && (
        <Alert tone="error" className="mt-3">
          {listError}
        </Alert>
      )}
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => (
          <li key={c.id} className="card flex flex-col p-4">
            <p className="font-heading font-bold text-sandalwood">{c.name}</p>
            <p className="text-xs text-muted">
              /{c.slug} · order {c.sort_order} · {usage.get(c.id) ?? 0} poojas
            </p>
            <p className="mt-1">
              <CoverageBadges tr={c.translations} fields={CATEGORY_TR_FIELDS} />
            </p>
            {c.description && <p className="mt-1 text-sm text-sandalwood-soft">{c.description}</p>}
            <div className="mt-3 flex gap-1">
              <button
                type="button"
                className="btn-ghost btn-sm"
                onClick={() => {
                  setError(null);
                  setEditing({ id: c.id, draft: {
                      slug: c.slug,
                      name: c.name,
                      description: c.description ?? '',
                      sort_order: String(c.sort_order),
                      tr: toTranslationDraft(c.translations, CATEGORY_TR_FIELDS),
                    },
                  });
                }}
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
              </button>
              <button type="button" className="btn-ghost btn-sm text-danger" onClick={() => remove(c)} disabled={busy === c.id}>
                {busy === c.id ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} Delete
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit category' : 'New category'}>
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            {(['name', 'slug', 'sort_order'] as const).map((k) => (
              <div key={k}>
                <label htmlFor={`cat-${k}`} className="label">
                  {k === 'sort_order' ? 'Sort order' : k === 'slug' ? 'Slug' : 'Name'}
                </label>
                <input
                  id={`cat-${k}`}
                  className="input"
                  value={editing.draft[k]}
                  onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, [k]: e.target.value } })}
                  inputMode={k === 'sort_order' ? 'numeric' : undefined}
                />
              </div>
            ))}
            <div>
              <label htmlFor="cat-desc" className="label">
                Description
              </label>
              <textarea
                id="cat-desc"
                rows={3}
                className="input"
                value={editing.draft.description}
                onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, description: e.target.value } })}
              />
            </div>
            <TranslationFields idPrefix="cat-tr" fields={CATEGORY_TR_FIELDS} value={editing.draft.tr} onChange={(tr) => setEditing({ ...editing, draft: { ...editing.draft, tr } })} />
            {error && <Alert tone="error">{error}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : 'Save category'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
