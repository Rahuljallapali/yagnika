'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { formatINR, friendlyError, type SamagriItem } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { en } from '@/lib/i18n/dictionaries/en';
import { CATALOG_BUCKET, fileStem, removePublicImage } from '@/lib/images';
import { ImageUpload } from '@/components/media/ImageUpload';
import { SamagriImage } from '@/components/media/SamagriImage';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';

import {
  CoverageBadges,
  fromTranslationDraft,
  toTranslationDraft,
  TranslationFields,
  type TranslationDraft,
  type TranslationFieldSpec,
} from '../TranslationFields';

const ITEM_TR_FIELDS: TranslationFieldSpec[] = [
  { key: 'name', label: 'Name' },
  { key: 'pack_label', label: 'Pack' },
];

type Draft = {
  slug: string;
  name: string;
  name_hindi: string;
  category: string;
  description: string;
  price: string;
  pack_label: string;
  is_available: boolean;
  sort_order: string;
  image_url: string;
  tr: TranslationDraft;
};

const toDraft = (i: SamagriItem | null, category: string): Draft => ({
  slug: i?.slug ?? '',
  name: i?.name ?? '',
  name_hindi: i?.name_hindi ?? '',
  category: i?.category ?? category,
  description: i?.description ?? '',
  price: String(i?.price ?? 0),
  pack_label: i?.pack_label ?? '1 pack',
  is_available: i?.is_available ?? true,
  sort_order: String(i?.sort_order ?? 0),
  image_url: i?.image_url ?? '',
  tr: toTranslationDraft(i?.translations, ITEM_TR_FIELDS),
});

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

  const savedImage = (id: string | null) => (id ? (items.find((x) => x.id === id)?.image_url ?? null) : null);

  /** Closing without saving: a photo uploaded in this session is unused — remove it from Storage. */
  function closeEditor() {
    if (editing && editing.draft.image_url && editing.draft.image_url !== savedImage(editing.id)) void removePublicImage(CATALOG_BUCKET, editing.draft.image_url);
    setEditing(null);
  }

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
    const price = Number(d.price);
    const sort = Number(d.sort_order || 0);
    if (!Number.isInteger(price) || price < 0) return setError('Price must be a whole number of rupees (0 = not sold).');
    if (d.pack_label.trim().length < 1) return setError('Enter what one pack is, e.g. “100 g pack”.');
    if (!Number.isInteger(sort)) return setError('Sort order must be a whole number.');
    const row = {
      slug: d.slug,
      name: d.name.trim(),
      name_hindi: d.name_hindi.trim() || null,
      category: d.category.trim(),
      description: d.description.trim() || null,
      price,
      pack_label: d.pack_label.trim(),
      is_available: d.is_available,
      sort_order: sort,
      image_url: d.image_url.trim() || null,
      translations: fromTranslationDraft(editing.id ? items.find((x) => x.id === editing.id)?.translations : null, d.tr, ITEM_TR_FIELDS),
    };
    setBusy('save');
    const { error: err } = editing.id ? await supabase.from('samagri_items').update(row).eq('id', editing.id) : await supabase.from('samagri_items').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'An item with this slug already exists.' : friendlyError(err));
    const previous = savedImage(editing.id);
    if (previous && previous !== row.image_url) void removePublicImage(CATALOG_BUCKET, previous);
    setEditing(null);
    router.refresh();
  }

  async function remove(i: SamagriItem) {
    if (!window.confirm(`Delete “${i.name}” from the master list?`)) return;
    setBusy(i.id);
    setListError(null);
    const { error: err } = await supabase.from('samagri_items').delete().eq('id', i.id);
    setBusy(null);
    if (err)
      return setListError(
        err.code === '23503'
          ? `“${i.name}” can’t be deleted because it is used in a pooja checklist or in past orders. Remove it from the checklists, or untick “Available in the shop” to stop selling it — past orders keep their history.`
          : friendlyError(err),
      );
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
            setEditing({ id: null, draft: toDraft(null, categories[0] ?? '') });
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
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3">Pack</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.map((i) => (
              <tr key={i.id} className="hover:bg-sand/30">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-3">
                    <SamagriImage item={i} alt="" size={40} />
                    <div className="min-w-0">
                      <span className="font-semibold text-sandalwood">{i.name}</span>
                      {i.name_hindi && <span className="ml-1.5 font-deva text-sandalwood-soft">{i.name_hindi}</span>}
                      <span className="block text-xs text-muted">
                        {i.slug}
                        {i.track_stock && (
                          <>
                            {' · '}
                            <Link href={`/admin/stock?item=${i.id}`} className={i.stock_qty <= 0 ? 'font-semibold text-danger hover:underline' : 'hover:text-saffron hover:underline'}>
                              {i.stock_qty} in stock
                            </Link>
                          </>
                        )}
                      </span>
                      <span className="mt-1 block">
                        <CoverageBadges tr={i.translations} fields={ITEM_TR_FIELDS} />
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-xs">{i.category}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{i.price > 0 ? formatINR(i.price) : <span className="text-muted">—</span>}</td>
                <td className="px-4 py-2.5 text-xs">{i.pack_label}</td>
                <td className="px-4 py-2.5">
                  <StatusBadge tone={i.is_available && i.price > 0 ? 'done' : 'cancelled'}>
                    {!i.is_available ? 'Unavailable' : i.price > 0 ? 'On sale' : 'Not priced'}
                  </StatusBadge>
                </td>
                <td className="px-4 py-2.5">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setError(null);
                        setEditing({ id: i.id, draft: toDraft(i, i.category) });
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

      <Modal open={!!editing} onClose={closeEditor} title={editing?.id ? 'Edit samagri item' : 'New samagri item'}>
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div>
              <p className="label">Picture</p>
              <ImageUpload
                bucket={CATALOG_BUCKET}
                shape="square"
                labels={en.media}
                value={editing.draft.image_url || null}
                onChange={(url) => {
                  const prev = editing.draft.image_url;
                  if (prev && prev !== savedImage(editing.id) && prev !== url) void removePublicImage(CATALOG_BUCKET, prev);
                  setEditing((ed) => (ed ? { ...ed, draft: { ...ed.draft, image_url: url ?? '' } } : ed));
                }}
                makePath={(ext) => `items/${fileStem(editing.draft.slug || editing.draft.name || 'item')}-${Date.now()}.${ext}`}
                hint={
                  editing.draft.image_url
                    ? 'Uploaded photo. Remove it to go back to the generated artwork.'
                    : 'No photo uploaded — the generated artwork is shown. Upload a JPG, PNG or WebP (resized to 1200 px).'
                }
                fallback={<SamagriImage item={{ slug: editing.draft.slug || 'item', category: editing.draft.category, image_url: null }} alt="" size={128} className="!h-full !w-full !rounded-none border-0" />}
              />
            </div>
            <p className="hint -mt-2">
              Stock is managed in{' '}
              <Link href="/admin/stock" className="font-semibold text-saffron hover:underline">
                Admin → Stock
              </Link>
              .
            </p>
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
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="si-price" className="label">
                  Price (₹ per pack)
                </label>
                <input
                  id="si-price"
                  inputMode="numeric"
                  className="input"
                  value={editing.draft.price}
                  onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, price: e.target.value.replace(/\D/g, '') } })}
                />
              </div>
              <div>
                <label htmlFor="si-pack" className="label">
                  Pack
                </label>
                <input
                  id="si-pack"
                  className="input"
                  placeholder="100 g pack"
                  value={editing.draft.pack_label}
                  onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, pack_label: e.target.value } })}
                />
              </div>
              <div>
                <label htmlFor="si-sort" className="label">
                  Sort order
                </label>
                <input
                  id="si-sort"
                  inputMode="numeric"
                  className="input"
                  value={editing.draft.sort_order}
                  onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, sort_order: e.target.value.replace(/[^\d-]/g, '') } })}
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-sandalwood">
              <input
                type="checkbox"
                className="h-4 w-4 accent-saffron"
                checked={editing.draft.is_available}
                onChange={(e) => setEditing({ ...editing, draft: { ...editing.draft, is_available: e.target.checked } })}
              />
              Available in the shop
            </label>
            <p className="hint -mt-2">Kit prices of every pooja that uses this item update automatically.</p>
            <TranslationFields idPrefix="si-tr" fields={ITEM_TR_FIELDS} value={editing.draft.tr} onChange={(tr) => setEditing({ ...editing, draft: { ...editing.draft, tr } })} />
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
              <button type="button" className="btn-ghost" onClick={closeEditor}>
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
