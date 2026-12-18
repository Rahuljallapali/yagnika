'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Trash2 } from 'lucide-react';
import { formatDuration, formatINR, friendlyError, poojaDeityImage, type Pooja, type PoojaCategory } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { en } from '@/lib/i18n/dictionaries/en';
import { CATALOG_BUCKET, fileStem, removePublicImage } from '@/lib/images';
import { ImageUpload } from '@/components/media/ImageUpload';
import { PoojaImage } from '@/components/media/PoojaImage';
import {
  CoverageBadges,
  fromTranslationDraft,
  toTranslationDraft,
  TranslationFields,
  type TranslationDraft,
  type TranslationFieldSpec,
} from '../TranslationFields';

const POOJA_TR_FIELDS: TranslationFieldSpec[] = [
  { key: 'name', label: 'Name' },
  { key: 'deity', label: 'Deity' },
  { key: 'occasions', label: 'Occasions', list: true },
  { key: 'short_description', label: 'Short description', multiline: true },
  { key: 'description', label: 'Full description', multiline: true },
  { key: 'significance', label: 'Significance', multiline: true },
];
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';

type Draft = {
  slug: string;
  name: string;
  name_sanskrit: string;
  category_id: string;
  deity: string;
  occasions: string;
  short_description: string;
  description: string;
  significance: string;
  duration_minutes: string;
  duration_max_minutes: string;
  base_dakshina: string;
  price_varies: boolean;
  pandits_needed: string;
  image_url: string;
  is_active: boolean;
  sort_order: string;
  tr: TranslationDraft;
};

const toDraft = (p: Pooja | null, categories: PoojaCategory[]): Draft => ({
  slug: p?.slug ?? '',
  name: p?.name ?? '',
  name_sanskrit: p?.name_sanskrit ?? '',
  category_id: p?.category_id ?? categories[0]?.id ?? '',
  deity: p?.deity ?? '',
  occasions: p?.occasions.join(', ') ?? '',
  short_description: p?.short_description ?? '',
  description: p?.description ?? '',
  significance: p?.significance ?? '',
  duration_minutes: String(p?.duration_minutes ?? 120),
  duration_max_minutes: p?.duration_max_minutes ? String(p.duration_max_minutes) : '',
  base_dakshina: String(p?.base_dakshina ?? ''),
  price_varies: p?.price_varies ?? false,
  pandits_needed: String(p?.pandits_needed ?? 1),
  image_url: p?.image_url ?? '',
  is_active: p?.is_active ?? true,
  sort_order: String(p?.sort_order ?? 0),
  tr: toTranslationDraft(p?.translations, POOJA_TR_FIELDS),
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export function PoojaAdmin({ poojas, categories, bookingCounts }: { poojas: Pooja[]; categories: PoojaCategory[]; bookingCounts: Record<string, number> }) {
  const router = useRouter();
  const supabase = createClient();
  const [deleting, setDeleting] = useState<Pooja | null>(null);
  const [confirmName, setConfirmName] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function deletePermanently() {
    if (!deleting || confirmName.trim() !== deleting.name) return;
    setBusy(`del-${deleting.id}`);
    setDeleteError(null);
    const { error: err } = await supabase.rpc('admin_delete_pooja', { p_pooja_id: deleting.id });
    setBusy(null);
    if (err) return setDeleteError(friendlyError(err));
    if (deleting.image_url) void removePublicImage(CATALOG_BUCKET, deleting.image_url);
    setDeleting(null);
    router.refresh();
  }
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const catSlug = new Map(categories.map((c) => [c.id, c.slug]));
  const savedImage = (id: string | null) => (id ? (poojas.find((x) => x.id === id)?.image_url ?? null) : null);

  /** Closing the editor without saving: a photo uploaded in this session is not used anywhere — remove it. */
  function closeEditor() {
    if (editing && editing.draft.image_url && editing.draft.image_url !== savedImage(editing.id)) void removePublicImage(CATALOG_BUCKET, editing.draft.image_url);
    setEditing(null);
  }

  function set<K extends keyof Draft>(k: K, v: Draft[K]) {
    setEditing((e) => (e ? { ...e, draft: { ...e.draft, [k]: v } } : e));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setError(null);
    const duration = Number(d.duration_minutes);
    const durationMax = d.duration_max_minutes.trim() ? Number(d.duration_max_minutes) : null;
    const dakshina = Number(d.base_dakshina);
    const sort = Number(d.sort_order || 0);
    if (!/^[a-z0-9-]+$/.test(d.slug)) return setError('Slug may only contain lowercase letters, digits and hyphens.');
    if (d.name.trim().length < 3) return setError('Enter the pooja name.');
    if (!d.category_id) return setError('Choose a category.');
    if (d.deity.trim().length < 2) return setError('Enter the deity.');
    if (d.short_description.trim().length < 10) return setError('Enter a short description (at least 10 characters).');
    if (d.description.trim().length < 20) return setError('Enter the full description (at least 20 characters).');
    if (!Number.isInteger(duration) || duration < 15 || duration > 720) return setError('Duration must be 15–720 minutes.');
    if (durationMax !== null && (!Number.isInteger(durationMax) || durationMax <= duration || durationMax > 720))
      return setError('Maximum duration must be longer than the duration and at most 720 minutes (leave it empty for a fixed length).');
    if (!Number.isInteger(dakshina) || dakshina <= 0) return setError('Dakshina must be a positive whole number of rupees.');
    if (!Number.isInteger(sort)) return setError('Sort order must be a whole number.');
    const team = Number(d.pandits_needed || 1);
    if (!Number.isInteger(team) || team < 1 || team > 21) return setError('Pandits needed must be 1–21.');

    const row = {
      slug: d.slug,
      name: d.name.trim(),
      name_sanskrit: d.name_sanskrit.trim() || null,
      category_id: d.category_id,
      deity: d.deity.trim(),
      occasions: d.occasions
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      short_description: d.short_description.trim(),
      description: d.description.trim(),
      significance: d.significance.trim() || null,
      duration_minutes: duration,
      duration_max_minutes: durationMax,
      base_dakshina: dakshina,
      price_varies: d.price_varies,
      pandits_needed: team,
      image_url: d.image_url.trim() || null,
      is_active: d.is_active,
      sort_order: sort,
      translations: fromTranslationDraft(editing.id ? poojas.find((x) => x.id === editing.id)?.translations : null, d.tr, POOJA_TR_FIELDS),
    };
    setBusy('save');
    const { error: err } = editing.id ? await supabase.from('poojas').update(row).eq('id', editing.id) : await supabase.from('poojas').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'A pooja with this slug already exists.' : friendlyError(err));
    // The previous photo was replaced or removed — tidy it out of Storage.
    const previous = savedImage(editing.id);
    if (previous && previous !== row.image_url) void removePublicImage(CATALOG_BUCKET, previous);
    setEditing(null);
    router.refresh();
  }

  async function toggleActive(p: Pooja) {
    setBusy(p.id);
    setListError(null);
    const { error: err } = await supabase.from('poojas').update({ is_active: !p.is_active }).eq('id', p.id);
    setBusy(null);
    if (err) return setListError(friendlyError(err));
    router.refresh();
  }

  const input = (k: keyof Draft, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) =>
    editing && (
      <div>
        <label htmlFor={`pj-${k}`} className="label">
          {label}
        </label>
        <input id={`pj-${k}`} className="input" value={String(editing.draft[k])} onChange={(e) => set(k, e.target.value as never)} {...extra} />
      </div>
    );
  const area = (k: keyof Draft, label: string, rows = 3) =>
    editing && (
      <div className="sm:col-span-2">
        <label htmlFor={`pj-${k}`} className="label">
          {label}
        </label>
        <textarea id={`pj-${k}`} rows={rows} className="input" value={String(editing.draft[k])} onChange={(e) => set(k, e.target.value as never)} />
      </div>
    );

  return (
    <section aria-labelledby="pj-h" className="mt-6">
      <div className="flex items-center justify-between gap-3">
        <h2 id="pj-h" className="text-xl font-bold">
          Poojas ({poojas.length})
        </h2>
        <button
          type="button"
          className="btn-primary btn-sm"
          disabled={categories.length === 0}
          onClick={() => {
            setError(null);
            setEditing({ id: null, draft: toDraft(null, categories) });
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> New pooja
        </button>
      </div>
      {categories.length === 0 && <p className="mt-2 text-sm text-muted">Create a category first.</p>}
      {listError && (
        <Alert tone="error" className="mt-3">
          {listError}
        </Alert>
      )}
      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Pooja</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3 text-right">Dakshina</th>
              <th className="px-4 py-3 text-right">
                Kit <span className="font-normal normal-case">(auto)</span>
              </th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {poojas.map((p) => (
              <tr key={p.id} className={p.is_active ? 'hover:bg-sand/30' : 'bg-stone-50 text-muted'}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <PoojaImage
                      pooja={{ ...p, categorySlug: catSlug.get(p.category_id) }}
                      alt=""
                      ratio="fill"
                      rounded="xl"
                      className={`h-12 w-16 shrink-0 ${p.is_active ? '' : 'opacity-60 grayscale'}`}
                    />
                    <div className="min-w-0">
                      <span className="font-semibold text-sandalwood">{p.name}</span>
                      <span className="block text-xs text-muted">
                        /{p.slug} · {p.deity} · {p.image_url ? 'photo' : poojaDeityImage(p.slug) ? 'deity picture' : 'artwork'}
                      </span>
                      <span className="mt-1 block">
                        <CoverageBadges tr={p.translations} fields={POOJA_TR_FIELDS} />
                      </span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">{catName.get(p.category_id) ?? '—'}</td>
                <td className="px-4 py-3">
                  {p.duration_max_minutes ? `${formatDuration(p.duration_minutes)} – ${formatDuration(p.duration_max_minutes)}` : formatDuration(p.duration_minutes)}
                  {p.pandits_needed > 1 && <span className="block text-[11px] font-normal text-muted">{p.pandits_needed} Pandits</span>}
                </td>
                <td className="px-4 py-3 text-right font-semibold">
                  {formatINR(p.base_dakshina)}
                  {p.price_varies && <span className="block text-[11px] font-normal text-muted">onwards</span>}
                </td>
                <td className="px-4 py-3 text-right">{p.samagri_kit_price ? formatINR(p.samagri_kit_price) : '—'}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={p.is_active ? 'done' : 'cancelled'}>{p.is_active ? 'Active' : 'Inactive'}</StatusBadge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <button
                      type="button"
                      className="btn-ghost btn-sm"
                      onClick={() => {
                        setError(null);
                        setEditing({ id: p.id, draft: toDraft(p, categories) });
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                    </button>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => toggleActive(p)} disabled={busy === p.id}>
                      {busy === p.id ? <Spinner /> : p.is_active ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />}
                      {p.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    <Link href={`/admin/samagri?pooja=${p.id}`} className="btn-ghost btn-sm">
                      Samagri
                    </Link>
                    {(bookingCounts[p.id] ?? 0) === 0 ? (
                      <button
                        type="button"
                        className="btn-ghost btn-sm !px-2 text-danger"
                        onClick={() => {
                          setDeleting(p);
                          setConfirmName('');
                          setListError(null);
                        }}
                        aria-label={`Delete ${p.name} permanently`}
                        title="Delete permanently (never booked)"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    ) : (
                      <span title={`Has ${bookingCounts[p.id]} booking${bookingCounts[p.id] === 1 ? '' : 's'} — deactivate instead`} className="inline-flex">
                        <button type="button" className="btn-ghost btn-sm !px-2 text-danger" disabled aria-label={`${p.name} has bookings — deactivate instead`}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title={deleting ? `Delete “${deleting.name}” permanently?` : 'Delete pooja'}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button type="button" className="btn-secondary" onClick={deletePermanently} disabled={!deleting || confirmName.trim() !== deleting.name || busy !== null}>
              {busy?.startsWith('del-') ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />} Delete permanently
            </button>
          </>
        }
      >
        {deleting && (
          <div className="space-y-3 text-sm text-sandalwood-soft">
            <p>
              This can’t be undone. The pooja and its Samagri checklist are removed, and it is taken out of any offers and Pandit specialisations. It has never been
              booked, so no booking history is affected.
            </p>
            <p>If you might want it back later, deactivate it instead.</p>
            <div>
              <label htmlFor="del-confirm" className="label">
                Type <span className="font-mono text-sandalwood">{deleting.name}</span> to confirm
              </label>
              <input id="del-confirm" className="input" value={confirmName} onChange={(e) => setConfirmName(e.target.value)} autoComplete="off" />
            </div>
            {deleteError && <Alert tone="error">{deleteError}</Alert>}
          </div>
        )}
      </Modal>

      <Modal open={!!editing} onClose={closeEditor} title={editing?.id ? 'Edit pooja' : 'New pooja'} size="xl">
        {editing && (
          <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pj-name" className="label">
                Name
              </label>
              <input
                id="pj-name"
                className="input"
                value={editing.draft.name}
                onChange={(e) => {
                  const name = e.target.value;
                  setEditing((ed) =>
                    ed ? { ...ed, draft: { ...ed.draft, name, slug: ed.id || ed.draft.slug !== slugify(ed.draft.name) ? ed.draft.slug : slugify(name) } } : ed,
                  );
                }}
              />
            </div>
            {input('slug', 'Slug (URL)', { pattern: '[a-z0-9-]+' })}
            {input('name_sanskrit', 'Name in Sanskrit / Devanagari')}
            <div>
              <label htmlFor="pj-cat" className="label">
                Category
              </label>
              <select id="pj-cat" className="input" value={editing.draft.category_id} onChange={(e) => set('category_id', e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            {input('deity', 'Deity')}
            {input('occasions', 'Occasions (comma-separated)')}
            {input('duration_minutes', editing.draft.duration_max_minutes ? 'Minimum duration (minutes)' : 'Duration (minutes)', { inputMode: 'numeric' })}
            <div>
              {input('duration_max_minutes', 'Maximum duration (minutes, optional)', { inputMode: 'numeric', placeholder: 'e.g. 180' })}
              <p className="hint">For poojas whose length depends on the rituals chosen — shown as a range (e.g. 1–3 hrs). Bookings reserve the Pandit for the maximum.</p>
            </div>
            {input('base_dakshina', editing.draft.price_varies ? 'Starting Dakshina (₹)' : 'Dakshina (₹)', { inputMode: 'numeric' })}
            <label className="flex items-start gap-2 self-end rounded-xl border border-line bg-white/70 p-3 text-sm">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-saffron" checked={editing.draft.price_varies} onChange={(e) => set('price_varies', e.target.checked)} />
              <span>
                <span className="block font-semibold text-sandalwood">Price varies (starting price)</span>
                <span className="block text-xs text-muted">Shown as “₹X onwards”. The Pandit confirms the final Dakshina — set it on the booking in Admin → Bookings.</span>
              </span>
            </label>
            <div>
              {input('pandits_needed', 'Pandits needed', { inputMode: 'numeric' })}
              <p className="hint">More than 1 for poojas done by a team (e.g. Rudrabhishekam with 5 Pandits). One lead Pandit accepts and brings the others; the Dakshina is for the whole team.</p>
            </div>
            <div>
              <p className="label">Samagri kit price</p>
              <p className="input bg-sand/50 text-sandalwood" aria-readonly="true">
                {editing.id ? formatINR(poojas.find((x) => x.id === editing.id)?.samagri_kit_price ?? 0) : formatINR(0)}
              </p>
              <p className="hint">Auto: sum of the default (required) Samagri items × packs. Edit them in Admin → Samagri.</p>
            </div>
            {input('sort_order', 'Sort order', { inputMode: 'numeric' })}
            {area('short_description', 'Short description', 2)}
            {area('description', 'Full description', 5)}
            {area('significance', 'Significance', 3)}
            <div className="sm:col-span-2">
              <p className="label">Picture</p>
              <ImageUpload
                bucket={CATALOG_BUCKET}
                labels={en.media}
                value={editing.draft.image_url || null}
                onChange={(url) => {
                  // A not-yet-saved upload being replaced / removed is unused — delete it right away.
                  const prev = editing.draft.image_url;
                  if (prev && prev !== savedImage(editing.id) && prev !== url) void removePublicImage(CATALOG_BUCKET, prev);
                  set('image_url', url ?? '');
                }}
                makePath={(ext) => `poojas/${fileStem(editing.draft.slug || editing.draft.name || 'pooja')}-${Date.now()}.${ext}`}
                hint={
                  editing.draft.image_url
                    ? 'Uploaded photo — shown everywhere this pooja appears. Remove it to go back to the default picture.'
                    : poojaDeityImage(editing.draft.slug)
                      ? `No photo uploaded — the default deity picture is in use (${poojaDeityImage(editing.draft.slug)!.credit}). Upload a photo (JPG, PNG or WebP, resized to 1200 px) to replace it.`
                      : 'No photo uploaded — the generated artwork is in use. Upload a photo (JPG, PNG or WebP, resized to 1200 px) to replace it.'
                }
                fallback={
                  <PoojaImage
                    pooja={{ slug: editing.draft.slug || 'pooja', deity: editing.draft.deity, image_url: null, categorySlug: catSlug.get(editing.draft.category_id) }}
                    alt=""
                    ratio="fill"
                    rounded="none"
                    className="h-full w-full"
                  />
                }
              />
            </div>
            <div className="sm:col-span-2">
              <TranslationFields idPrefix="pj-tr" fields={POOJA_TR_FIELDS} value={editing.draft.tr} onChange={(tr) => set('tr', tr)} />
            </div>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold text-sandalwood">
              <input type="checkbox" className="h-4 w-4 accent-saffron" checked={editing.draft.is_active} onChange={(e) => set('is_active', e.target.checked)} />
              Active (visible to devotees)
            </label>
            {error && (
              <div className="sm:col-span-2">
                <Alert tone="error">{error}</Alert>
              </div>
            )}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn-ghost" onClick={closeEditor}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : 'Save pooja'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
