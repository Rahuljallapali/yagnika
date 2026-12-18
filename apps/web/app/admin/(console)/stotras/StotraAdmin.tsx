'use client';

import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { BadgeCheck, Eye, EyeOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { friendlyError, STOTRA_CATEGORIES, STOTRA_CATEGORY_LABELS, type Stotra, type StotraCategory } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';

type Draft = {
  slug: string;
  category: StotraCategory;
  deity: string;
  title: string;
  title_te: string;
  title_hi: string;
  text_te: string;
  text_sa: string;
  text_en: string;
  meaning_en: string;
  meaning_te: string;
  meaning_hi: string;
  sort_order: string;
  is_published: boolean;
  reviewed: boolean;
  source: string;
  source_url: string;
  source_license: string;
};

const emptyDraft = (category: StotraCategory = 'SLOKA'): Draft => ({
  slug: '',
  category,
  deity: '',
  title: '',
  title_te: '',
  title_hi: '',
  text_te: '',
  text_sa: '',
  text_en: '',
  meaning_en: '',
  meaning_te: '',
  meaning_hi: '',
  sort_order: '0',
  is_published: false,
  reviewed: false,
  source: '',
  source_url: '',
  source_license: '',
});

const toDraft = (s: Stotra): Draft => ({
  slug: s.slug,
  category: s.category,
  deity: s.deity ?? '',
  title: s.title,
  title_te: s.titles?.te ?? '',
  title_hi: s.titles?.hi ?? '',
  text_te: s.text_te ?? '',
  text_sa: s.text_sa ?? '',
  text_en: s.text_en ?? '',
  meaning_en: s.meaning?.en ?? '',
  meaning_te: s.meaning?.te ?? '',
  meaning_hi: s.meaning?.hi ?? '',
  sort_order: String(s.sort_order),
  is_published: s.is_published,
  reviewed: s.reviewed,
  source: s.source ?? '',
  source_url: s.source_url ?? '',
  source_license: s.source_license ?? '',
});

const slugify = (v: string) =>
  v
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

const clean = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v.trim()).map(([k, v]) => [k, v.trim()]));

export function StotraAdmin({ stotras }: { stotras: Stotra[] }) {
  const router = useRouter();
  const supabase = createClient();
  const [filter, setFilter] = useState<StotraCategory | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // After a change the list reloads from the server; keep the clicked button's diya lit until it has.
  const [refreshing, startRefresh] = useTransition();
  const [lastAction, setLastAction] = useState<string | null>(null);
  const isBusy = (key: string) => busy === key || (refreshing && lastAction === key);
  const rowBusy = (id: string) => ['publish', 'verify', 'delete'].some((k) => isBusy(`${id}:${k}`));
  const reload = (key: string) => {
    setLastAction(key);
    startRefresh(() => router.refresh());
  };
  const [error, setError] = useState<string | null>(null);
  const [listError, setListError] = useState<string | null>(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return stotras.filter(
      (s) =>
        (filter === 'ALL' || s.category === filter) &&
        (!q || [s.title, s.titles?.te, s.titles?.hi, s.deity, s.slug].some((v) => v?.toLowerCase().includes(q))),
    );
  }, [stotras, filter, query]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const s of stotras) m.set(s.category, (m.get(s.category) ?? 0) + 1);
    return m;
  }, [stotras]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => editing && setEditing({ ...editing, draft: { ...editing.draft, [k]: v } });

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const d = editing.draft;
    setError(null);
    const slug = d.slug.trim() || slugify(d.title);
    if (!/^[a-z0-9-]+$/.test(slug)) return setError('Slug may only contain lowercase letters, digits and hyphens.');
    if (d.title.trim().length < 2) return setError('Enter the English title.');
    if (!d.text_te.trim() && !d.text_sa.trim() && !d.text_en.trim()) return setError('Add the text in at least one script.');
    const sort = Number(d.sort_order || 0);
    if (!Number.isInteger(sort)) return setError('Sort order must be a whole number.');
    if (d.source_url.trim() && !/^https:\/\//.test(d.source_url.trim())) return setError('The source link must start with https://');
    if (d.reviewed && !d.is_published && !window.confirm('This text is marked verified but not published. Save it unpublished?')) return;
    const row = {
      slug,
      category: d.category,
      deity: d.deity.trim() || null,
      title: d.title.trim(),
      titles: clean({ te: d.title_te, hi: d.title_hi }),
      text_te: d.text_te.trim() || null,
      text_sa: d.text_sa.trim() || null,
      text_en: d.text_en.trim() || null,
      meaning: clean({ en: d.meaning_en, te: d.meaning_te, hi: d.meaning_hi }),
      sort_order: sort,
      is_published: d.is_published,
      reviewed: d.reviewed,
      source: d.source.trim() || null,
      source_url: d.source_url.trim() || null,
      source_license: d.source_license.trim() || null,
    };
    setBusy('save');
    const { error: err } = editing.id ? await supabase.from('stotras').update(row).eq('id', editing.id) : await supabase.from('stotras').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? 'A text with this slug already exists.' : friendlyError(err));
    setEditing(null);
    reload('save');
  }

  async function patch(s: Stotra, change: Partial<Pick<Stotra, 'is_published' | 'reviewed'>>) {
    const key = `${s.id}:${'reviewed' in change ? 'verify' : 'publish'}`;
    setBusy(key);
    setListError(null);
    const { error: err } = await supabase.from('stotras').update(change).eq('id', s.id);
    setBusy(null);
    if (err) return setListError(friendlyError(err));
    reload(key);
  }

  /** Publish or unpublish every text currently shown (respects the category filter and search). */
  async function publishShown(publish: boolean) {
    const targets = shown.filter((s) => s.is_published !== publish);
    if (targets.length === 0) return;
    const unverified = targets.filter((s) => !s.reviewed).length;
    const scope = filter === 'ALL' && !query.trim() ? 'all texts' : 'the texts shown';
    const message = publish
      ? `Publish ${targets.length} of ${scope}? They will appear on the website and in the app.` +
        (unverified ? `\n\n${unverified} of them are not yet verified by a Pandit — devotees will see a “Being reviewed” note on those.` : '')
      : `Unpublish ${targets.length} of ${scope}? Devotees will no longer see them.`;
    if (!window.confirm(message)) return;
    const key = publish ? 'bulk:publish' : 'bulk:unpublish';
    setBusy(key);
    setListError(null);
    const { error: err } = await supabase
      .from('stotras')
      .update({ is_published: publish })
      .in(
        'id',
        targets.map((s) => s.id),
      );
    setBusy(null);
    if (err) return setListError(friendlyError(err));
    reload(key);
  }

  const toPublish = shown.filter((s) => !s.is_published).length;
  const toUnpublish = shown.length - toPublish;

  async function remove(s: Stotra) {
    if (!window.confirm(`Delete “${s.title}”? This cannot be undone.`)) return;
    const key = `${s.id}:delete`;
    setBusy(key);
    setListError(null);
    const { error: err } = await supabase.from('stotras').delete().eq('id', s.id);
    setBusy(null);
    if (err) return setListError(friendlyError(err));
    reload(key);
  }

  const textArea = (k: 'text_te' | 'text_sa' | 'text_en', label: string, lang: string) => (
    <div>
      <label htmlFor={`st-${k}`} className="label">
        {label}
      </label>
      <textarea id={`st-${k}`} lang={lang} rows={8} className="input font-mono text-sm leading-relaxed" value={editing?.draft[k] ?? ''} onChange={(e) => set(k, e.target.value)} />
    </div>
  );

  return (
    <section className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={cn('btn-sm', filter === 'ALL' ? 'btn-primary' : 'btn-outline')} onClick={() => setFilter('ALL')}>
          All ({stotras.length})
        </button>
        {STOTRA_CATEGORIES.map((c) => (
          <button key={c} type="button" className={cn('btn-sm', filter === c ? 'btn-primary' : 'btn-outline')} onClick={() => setFilter(c)}>
            {STOTRA_CATEGORY_LABELS[c].en} ({counts.get(c) ?? 0})
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="relative w-full max-w-sm">
          <span className="sr-only">Search</span>
          <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input className="input pl-9" placeholder="Search title, deity or slug" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-outline btn-sm" disabled={(isBusy('bulk:publish') || isBusy('bulk:unpublish')) || toPublish === 0} onClick={() => publishShown(true)}>
            {isBusy('bulk:publish') ? <Spinner /> : <Eye className="h-3.5 w-3.5" aria-hidden />} Publish all{filter !== 'ALL' || query.trim() ? ' shown' : ''} ({toPublish})
          </button>
          <button type="button" className="btn-ghost btn-sm" disabled={(isBusy('bulk:publish') || isBusy('bulk:unpublish')) || toUnpublish === 0} onClick={() => publishShown(false)}>
            {isBusy('bulk:unpublish') ? <Spinner /> : <EyeOff className="h-3.5 w-3.5" aria-hidden />} Unpublish all{filter !== 'ALL' || query.trim() ? ' shown' : ''} ({toUnpublish})
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={() => {
              setError(null);
              setEditing({ id: null, draft: emptyDraft(filter === 'ALL' ? 'SLOKA' : filter) });
            }}
          >
            <Plus className="h-4 w-4" aria-hidden /> New text
          </button>
        </div>
      </div>
      {listError && <Alert tone="error">{listError}</Alert>}

      {shown.length === 0 ? (
        <p className="text-sm text-sandalwood-soft">No texts here yet.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {shown.map((s) => (
            <li key={s.id} className="card flex flex-col p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-heading font-bold text-sandalwood">{s.title}</p>
                  {s.titles?.te && <p className="text-sm text-sandalwood-soft">{s.titles.te}</p>}
                  <p className="text-xs text-muted">
                    {STOTRA_CATEGORY_LABELS[s.category].en}
                    {s.deity ? ` · ${s.deity}` : ''} · /{s.slug} · order {s.sort_order}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn('badge', s.is_published ? 'bg-green-100 text-success' : 'bg-stone-100 text-muted')}>{s.is_published ? 'Published' : 'Draft'}</span>
                  <span className={cn('badge', s.reviewed ? 'bg-amber-100 text-gold-deep' : 'bg-red-50 text-danger')}>{s.reviewed ? 'Verified' : 'Needs pandit review'}</span>
                </div>
              </div>
              <p className="mt-1 text-xs text-muted">
                Scripts: {[s.text_te && 'Telugu', s.text_sa && 'Devanagari', s.text_en && 'English'].filter(Boolean).join(', ')}
              </p>
              <div className="mt-3 flex flex-wrap gap-1">
                <button
                  type="button"
                  className="btn-ghost btn-sm"
                  onClick={() => {
                    setError(null);
                    setEditing({ id: s.id, draft: toDraft(s) });
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </button>
                <button type="button" className="btn-ghost btn-sm" disabled={rowBusy(s.id)} onClick={() => patch(s, { is_published: !s.is_published })}>
                  {isBusy(`${s.id}:publish`) ? <Spinner /> : s.is_published ? <EyeOff className="h-3.5 w-3.5" aria-hidden /> : <Eye className="h-3.5 w-3.5" aria-hidden />} {s.is_published ? 'Unpublish' : 'Publish'}
                </button>
                <button type="button" className="btn-ghost btn-sm" disabled={rowBusy(s.id)} onClick={() => patch(s, { reviewed: !s.reviewed })}>
                  {isBusy(`${s.id}:verify`) ? <Spinner /> : <BadgeCheck className="h-3.5 w-3.5" aria-hidden />} {s.reviewed ? 'Mark not verified' : 'Mark verified'}
                </button>
                <button type="button" className="btn-ghost btn-sm text-danger" disabled={rowBusy(s.id)} onClick={() => remove(s)}>
                  {isBusy(`${s.id}:delete`) ? <Spinner /> : <Trash2 className="h-3.5 w-3.5" aria-hidden />} Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit text' : 'New text'} size="xl">
        {editing && (
          <form onSubmit={save} noValidate className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="st-category" className="label">
                  Category
                </label>
                <select id="st-category" className="input" value={editing.draft.category} onChange={(e) => set('category', e.target.value as StotraCategory)}>
                  {STOTRA_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {STOTRA_CATEGORY_LABELS[c].en} — {STOTRA_CATEGORY_LABELS[c].te}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="st-deity" className="label">
                  Deity (optional)
                </label>
                <input id="st-deity" className="input" placeholder="Ganesha, Shiva, Vishnu, Lakshmi…" value={editing.draft.deity} onChange={(e) => set('deity', e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="st-title" className="label">
                  Title (English)
                </label>
                <input id="st-title" className="input" value={editing.draft.title} onChange={(e) => set('title', e.target.value)} />
              </div>
              <div>
                <label htmlFor="st-title-te" className="label">
                  Title (Telugu)
                </label>
                <input id="st-title-te" lang="te" className="input" value={editing.draft.title_te} onChange={(e) => set('title_te', e.target.value)} />
              </div>
              <div>
                <label htmlFor="st-title-hi" className="label">
                  Title (Hindi)
                </label>
                <input id="st-title-hi" lang="hi" className="input" value={editing.draft.title_hi} onChange={(e) => set('title_hi', e.target.value)} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="st-slug" className="label">
                  Slug (web address)
                </label>
                <input id="st-slug" className="input" placeholder={slugify(editing.draft.title) || 'e.g. lalitha-sahasranamam'} value={editing.draft.slug} onChange={(e) => set('slug', e.target.value)} />
              </div>
              <div>
                <label htmlFor="st-sort" className="label">
                  Sort order
                </label>
                <input id="st-sort" className="input" inputMode="numeric" value={editing.draft.sort_order} onChange={(e) => set('sort_order', e.target.value)} />
              </div>
            </div>
            <p className="text-xs text-muted">Text: one verse or line per line; leave a blank line between verses. Fill at least one script.</p>
            {textArea('text_te', 'Text — Telugu script', 'te')}
            {textArea('text_sa', 'Text — Devanagari (Sanskrit)', 'sa')}
            {textArea('text_en', 'Text — English transliteration', 'en')}
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['meaning_en', 'Meaning (English)', 'en'],
                  ['meaning_te', 'Meaning (Telugu)', 'te'],
                  ['meaning_hi', 'Meaning (Hindi)', 'hi'],
                ] as const
              ).map(([k, label, lang]) => (
                <div key={k}>
                  <label htmlFor={`st-${k}`} className="label">
                    {label}
                  </label>
                  <textarea id={`st-${k}`} lang={lang} rows={4} className="input text-sm" value={editing.draft[k]} onChange={(e) => set(k, e.target.value)} />
                </div>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  ['source', 'Source (e.g. Sanskrit Wikisource)', 120],
                  ['source_url', 'Source link (https://…)', 500],
                  ['source_license', 'Licence (e.g. CC BY-SA 4.0)', 60],
                ] as const
              ).map(([k, label, max]) => (
                <div key={k}>
                  <label htmlFor={`st-${k}`} className="label">
                    {label}
                  </label>
                  <input id={`st-${k}`} className="input text-sm" maxLength={max} value={editing.draft[k]} onChange={(e) => set(k, e.target.value)} />
                </div>
              ))}
            </div>
            <p className="text-xs text-muted">Fill the source for texts taken from elsewhere: it is shown under the text, and licences such as CC BY-SA require it.</p>
            <div className="flex flex-wrap gap-5">
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={editing.draft.is_published} onChange={(e) => set('is_published', e.target.checked)} /> Published (visible in the app)
              </label>
              <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={editing.draft.reviewed} onChange={(e) => set('reviewed', e.target.checked)} /> Verified by a Pandit
              </label>
            </div>
            {error && <Alert tone="error">{error}</Alert>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : 'Save text'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </section>
  );
}
