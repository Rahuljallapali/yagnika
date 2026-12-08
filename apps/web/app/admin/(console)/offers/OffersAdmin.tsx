'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { BadgePercent, Info, ListChecks, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, type AdminOfferStats, type Offer, type OfferDiscountType, type OfferScope } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { adminOfferSummary, fromIstInput, offerState, toIstInput, type OfferState } from '@/lib/offers';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { CoverageBadges, fromTranslationDraft, toTranslationDraft, TranslationFields, type TranslationDraft, type TranslationFieldSpec } from '../TranslationFields';

const OFFER_TR_FIELDS: TranslationFieldSpec[] = [
  { key: 'title', label: 'Title' },
  { key: 'description', label: 'Description', multiline: true },
];

const STATE_BADGE: Record<OfferState, { tone: 'live' | 'waiting' | 'cancelled' | 'neutral' | 'done'; label: string }> = {
  LIVE: { tone: 'done', label: 'Live' },
  SCHEDULED: { tone: 'waiting', label: 'Scheduled' },
  ENDED: { tone: 'cancelled', label: 'Ended' },
  PAUSED: { tone: 'neutral', label: 'Paused' },
  USED_UP: { tone: 'cancelled', label: 'Used up' },
};
const SCOPE_LABEL: Record<OfferScope, string> = { ANY: 'Bookings & Samagri', BOOKING: 'Pooja bookings', SAMAGRI: 'Samagri orders' };
const CODE_RE = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;

type Draft = {
  code: string;
  title: string;
  description: string;
  tr: TranslationDraft;
  discount_type: OfferDiscountType;
  discount_value: string;
  max_discount: string;
  scope: OfferScope;
  pooja_ids: string[];
  item_ids: string[];
  min_order_amount: string;
  first_order_only: boolean;
  auto_apply: boolean;
  is_public: boolean;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  usage_limit: string;
  per_user_limit: string;
};

const toDraft = (o: Offer | null): Draft => ({
  code: o?.code ?? '',
  title: o?.title ?? '',
  description: o?.description ?? '',
  tr: toTranslationDraft(o?.translations, OFFER_TR_FIELDS),
  discount_type: o?.discount_type ?? 'PERCENT',
  discount_value: o ? String(o.discount_value) : '',
  max_discount: o?.max_discount ? String(o.max_discount) : '',
  scope: o?.scope ?? 'ANY',
  pooja_ids: o?.pooja_ids ?? [],
  item_ids: o?.item_ids ?? [],
  min_order_amount: o ? String(o.min_order_amount) : '0',
  first_order_only: o?.first_order_only ?? false,
  auto_apply: o?.auto_apply ?? false,
  is_public: o?.is_public ?? true,
  is_active: o?.is_active ?? true,
  starts_at: toIstInput(o?.starts_at ?? null),
  ends_at: toIstInput(o?.ends_at ?? null),
  usage_limit: o?.usage_limit ? String(o.usage_limit) : '',
  per_user_limit: String(o?.per_user_limit ?? 1),
});

const int = (s: string) => (s.trim() === '' ? null : Number(s));
const nowMs = () => Date.now();

type Redemption = {
  id: string;
  discount_amount: number;
  released_at: string | null;
  created_at: string;
  profiles: { full_name: string | null; email: string | null } | null;
  bookings: { id: string; booking_code: string; status: string } | null;
  samagri_orders: { id: string; order_code: string; status: string } | null;
};

export function OffersAdmin({
  offers,
  stats,
  poojas,
  items,
}: {
  offers: Offer[];
  stats: AdminOfferStats[];
  poojas: { id: string; name: string; is_active: boolean }[];
  items: { id: string; name: string; category: string; price: number }[];
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<OfferState | 'ALL'>('ALL');
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [usageOf, setUsageOf] = useState<Offer | null>(null);
  const [usage, setUsage] = useState<{ offerId: string; rows: Redemption[] | null; error: string | null } | null>(null);
  const [poojaQ, setPoojaQ] = useState('');
  const [itemQ, setItemQ] = useState('');

  const statsBy = useMemo(() => new Map(stats.map((s) => [s.offer_id, s])), [stats]);
  const now = nowMs();
  const stateOf = (o: Offer) => offerState(o, statsBy.get(o.id)?.uses ?? 0, now);
  const shown = filter === 'ALL' ? offers : offers.filter((o) => stateOf(o) === filter);
  const poojaName = useMemo(() => new Map(poojas.map((p) => [p.id, p.name])), [poojas]);

  // usage list for the open offer
  const usageId = usageOf?.id ?? null;
  useEffect(() => {
    if (!usageId) return;
    let cancelled = false;
    createClient()
      .from('offer_redemptions')
      .select('id, discount_amount, released_at, created_at, profiles(full_name, email), bookings(id, booking_code, status), samagri_orders(id, order_code, status)')
      .eq('offer_id', usageId)
      .order('created_at', { ascending: false })
      .limit(300)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        setUsage({ offerId: usageId, rows: err ? [] : ((data ?? []) as unknown as Redemption[]), error: err ? friendlyError(err) : null });
      });
    return () => {
      cancelled = true;
    };
  }, [usageId]);
  const usageRows = usage && usage.offerId === usageId ? usage : null;

  function set<K extends keyof Draft>(k: K, v: Draft[K]) {
    setEditing((e) => (e ? { ...e, draft: { ...e.draft, [k]: v } } : e));
  }
  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  // What the draft would save (also feeds the live summary).
  const parsed = editing
    ? {
        code: editing.draft.code.trim().toUpperCase() || null,
        discount_type: editing.draft.discount_type,
        discount_value: Number(editing.draft.discount_value) || 0,
        max_discount: editing.draft.discount_type === 'PERCENT' ? int(editing.draft.max_discount) : null,
        scope: editing.draft.scope,
        pooja_ids: editing.draft.pooja_ids,
        item_ids: editing.draft.scope === 'BOOKING' ? [] : editing.draft.item_ids,
        min_order_amount: Number(editing.draft.min_order_amount || 0),
        first_order_only: editing.draft.first_order_only,
        auto_apply: editing.draft.auto_apply,
        starts_at: fromIstInput(editing.draft.starts_at),
        ends_at: fromIstInput(editing.draft.ends_at),
        usage_limit: int(editing.draft.usage_limit),
        per_user_limit: Number(editing.draft.per_user_limit || 1),
      }
    : null;

  async function save(e: FormEvent) {
    e.preventDefault();
    if (!editing || !parsed) return;
    const d = editing.draft;
    setError(null);
    if (parsed.code && !CODE_RE.test(parsed.code)) return setError('Code: 3–24 characters, letters A–Z, digits, “_” or “-”, starting with a letter or digit.');
    if (!parsed.code && !parsed.auto_apply) return setError('Give the offer a code, or turn on “Apply automatically”.');
    if (d.title.trim().length < 2 || d.title.trim().length > 80) return setError('Title: 2–80 characters.');
    if (d.description.trim().length > 300) return setError('Description: at most 300 characters.');
    if (!Number.isInteger(parsed.discount_value) || parsed.discount_value <= 0) return setError('Enter the discount as a whole number.');
    if (parsed.discount_type === 'PERCENT' && parsed.discount_value > 100) return setError('A percentage discount can be at most 100%.');
    if (parsed.max_discount !== null && (!Number.isInteger(parsed.max_discount) || parsed.max_discount <= 0)) return setError('The maximum discount must be a whole number of rupees.');
    if (!Number.isInteger(parsed.min_order_amount) || parsed.min_order_amount < 0) return setError('The minimum order must be 0 or more rupees.');
    if (d.starts_at && !parsed.starts_at) return setError('Check the start date and time.');
    if (d.ends_at && !parsed.ends_at) return setError('Check the end date and time.');
    if (parsed.starts_at && parsed.ends_at && parsed.ends_at <= parsed.starts_at) return setError('The offer must end after it starts.');
    if (parsed.usage_limit !== null && (!Number.isInteger(parsed.usage_limit) || parsed.usage_limit <= 0)) return setError('The total usage limit must be 1 or more (or empty for unlimited).');
    if (!Number.isInteger(parsed.per_user_limit) || parsed.per_user_limit < 1 || parsed.per_user_limit > 100) return setError('Uses per devotee: 1–100.');

    const existing = editing.id ? offers.find((o) => o.id === editing.id) : null;
    const row = {
      ...parsed,
      title: d.title.trim(),
      description: d.description.trim() || null,
      translations: fromTranslationDraft(existing?.translations, d.tr, OFFER_TR_FIELDS),
      is_public: d.is_public,
      is_active: d.is_active,
    };
    setBusy('save');
    const supabase = createClient();
    const { error: err } = editing.id ? await supabase.from('offers').update(row).eq('id', editing.id) : await supabase.from('offers').insert(row);
    setBusy(null);
    if (err) return setError(err.code === '23505' ? `The code ${parsed.code} is already used by another offer.` : friendlyError(err));
    setNotice({ tone: 'success', text: editing.id ? `“${row.title}” saved.` : `“${row.title}” created.` });
    setEditing(null);
    router.refresh();
  }

  async function toggleActive(o: Offer) {
    setBusy(o.id);
    setNotice(null);
    const { error: err } = await createClient().from('offers').update({ is_active: !o.is_active }).eq('id', o.id);
    setBusy(null);
    if (err) return setNotice({ tone: 'error', text: friendlyError(err) });
    setNotice({ tone: 'success', text: o.is_active ? `“${o.title}” is paused — it can’t be used until resumed.` : `“${o.title}” is active again.` });
    router.refresh();
  }

  async function remove(o: Offer) {
    setNotice(null);
    const supabase = createClient();
    const { count } = await supabase.from('offer_redemptions').select('id', { count: 'exact', head: true }).eq('offer_id', o.id);
    if ((count ?? 0) > 0) {
      setNotice({ tone: 'error', text: `“${o.title}” has been used ${count} time${count === 1 ? '' : 's'}, so it can’t be deleted (its history stays with those bookings and orders). Pause it instead.` });
      return;
    }
    if (!window.confirm(`Delete the offer “${o.title}”${o.code ? ` (${o.code})` : ''}? This cannot be undone.`)) return;
    setBusy(o.id);
    const { error: err } = await supabase.from('offers').delete().eq('id', o.id);
    setBusy(null);
    if (err) return setNotice({ tone: 'error', text: friendlyError(err) });
    setNotice({ tone: 'success', text: `“${o.title}” deleted.` });
    router.refresh();
  }

  const counts: Record<OfferState | 'ALL', number> = { ALL: offers.length, LIVE: 0, SCHEDULED: 0, PAUSED: 0, ENDED: 0, USED_UP: 0 };
  for (const o of offers) counts[stateOf(o)]++;

  const filteredPoojas = poojas.filter((p) => !poojaQ.trim() || p.name.toLowerCase().includes(poojaQ.trim().toLowerCase()));
  const filteredItems = items.filter((i) => !itemQ.trim() || `${i.name} ${i.category}`.toLowerCase().includes(itemQ.trim().toLowerCase()));

  return (
    <div>
      <div className="mt-6 flex gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
        <div className="space-y-1">
          <p>
            <strong>Yagnika bears every discount.</strong> The Pandit’s Dakshina is never reduced, so their earnings and payouts are unaffected — only the total the
            devotee pays goes down.
          </p>
          <p>
            Devotees type a code at checkout. If they don’t, the best <em>automatic</em> offer that fits is applied for them. Cancelling a booking or order gives the
            use back. An order fully covered by an offer needs no payment.
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Offer status filter" className="flex flex-wrap gap-2">
          {(['ALL', 'LIVE', 'SCHEDULED', 'PAUSED', 'ENDED', 'USED_UP'] as const).map((f) => (
            <button key={f} type="button" className="chip text-xs" aria-pressed={filter === f} onClick={() => setFilter(f)}>
              {f === 'ALL' ? 'All' : STATE_BADGE[f].label}
              <span className={cn('rounded-full px-1.5 text-[10px] font-bold', filter === f ? 'bg-white/25' : 'bg-sand')}>{counts[f]}</span>
            </button>
          ))}
        </nav>
        <button
          type="button"
          className="btn-primary btn-sm"
          onClick={() => {
            setError(null);
            setEditing({ id: null, draft: toDraft(null) });
          }}
        >
          <Plus className="h-4 w-4" aria-hidden /> New offer
        </button>
      </div>

      {notice && (
        <Alert tone={notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}

      {shown.length === 0 ? (
        <div className="mt-6">
          <EmptyState title={offers.length === 0 ? 'No offers yet' : 'No offers in this list'}>
            {offers.length === 0 ? 'Create a code like DIWALI10, or an automatic welcome offer for first bookings.' : 'Choose another filter.'}
          </EmptyState>
        </div>
      ) : (
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Offer</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">For</th>
                <th className="px-4 py-3 text-right">Uses</th>
                <th className="px-4 py-3 text-right">Given away</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((o) => {
                const st = statsBy.get(o.id);
                const state = stateOf(o);
                return (
                  <tr key={o.id} className={cn('align-top hover:bg-sand/30', !o.is_active && 'text-muted')}>
                    <td className="max-w-sm px-4 py-3">
                      <span className="font-semibold text-sandalwood">{o.title}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-1.5">
                        {o.code ? (
                          <span className="rounded border border-dashed border-saffron px-1.5 font-mono text-xs font-bold tracking-wider text-saffron-dark">{o.code}</span>
                        ) : null}
                        {o.auto_apply && <span className="badge bg-green-50 text-success ring-1 ring-success/30">Automatic</span>}
                        {!o.is_public && <span className="badge bg-stone-100 text-muted">Hidden</span>}
                        <CoverageBadges tr={o.translations} fields={OFFER_TR_FIELDS} />
                      </span>
                      <span className="mt-1 block text-xs text-muted">{adminOfferSummary(o)}</span>
                    </td>
                    <td className="px-4 py-3 font-heading text-base font-bold whitespace-nowrap text-vermilion">
                      {o.discount_type === 'PERCENT' ? `${o.discount_value}%` : formatINR(o.discount_value)}
                      {o.discount_type === 'PERCENT' && o.max_discount && <span className="block font-sans text-[11px] font-normal text-muted">max {formatINR(o.max_discount)}</span>}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {SCOPE_LABEL[o.scope]}
                      {o.pooja_ids.length > 0 && (
                        <span className="block text-muted" title={o.pooja_ids.map((id) => poojaName.get(id) ?? id).join(', ')}>
                          {o.pooja_ids.length} pooja{o.pooja_ids.length === 1 ? '' : 's'}
                        </span>
                      )}
                      {o.item_ids.length > 0 && (
                        <span className="block text-muted">
                          {o.item_ids.length} Samagri item{o.item_ids.length === 1 ? '' : 's'}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-semibold">
                        {st?.uses ?? 0}
                        {o.usage_limit ? ` / ${o.usage_limit}` : ''}
                      </span>
                      <span className="block text-[11px] text-muted">
                        {st?.devotees ?? 0} devotee{st?.devotees === 1 ? '' : 's'}
                        {st?.released ? ` · ${st.released} returned` : ''}
                      </span>
                      {st?.last_used_at && <span className="block text-[11px] text-muted">last {formatDateTimeIST(st.last_used_at)}</span>}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(st?.discount_total ?? 0)}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge tone={STATE_BADGE[state].tone}>{STATE_BADGE[state].label}</StatusBadge>
                      <span className="mt-0.5 block text-[11px] text-muted">
                        {o.starts_at && state === 'SCHEDULED' ? `from ${formatDateTimeIST(o.starts_at)}` : o.ends_at ? `until ${formatDateTimeIST(o.ends_at)}` : 'no end date'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        role="switch"
                        aria-checked={o.is_active}
                        aria-label={`${o.is_active ? 'Pause' : 'Resume'} ${o.title}`}
                        onClick={() => toggleActive(o)}
                        disabled={busy !== null}
                        className={cn('relative h-5 w-9 rounded-full transition disabled:opacity-60', o.is_active ? 'bg-success' : 'bg-stone-300')}
                      >
                        <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', o.is_active ? 'left-[18px]' : 'left-0.5')} />
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1 whitespace-nowrap">
                        <button
                          type="button"
                          className="btn-ghost btn-sm"
                          onClick={() => {
                            setError(null);
                            setEditing({ id: o.id, draft: toDraft(o) });
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                        </button>
                        <button type="button" className="btn-ghost btn-sm" onClick={() => setUsageOf(o)}>
                          <ListChecks className="h-3.5 w-3.5" aria-hidden /> Usage
                        </button>
                        <button type="button" className="btn-ghost btn-sm !px-2 text-danger" onClick={() => remove(o)} disabled={busy !== null} aria-label={`Delete ${o.title}`}>
                          {busy === o.id ? <Spinner /> : <Trash2 className="h-4 w-4" aria-hidden />}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / edit */}
      <Modal open={!!editing} onClose={() => setEditing(null)} title={editing?.id ? 'Edit offer' : 'New offer'} size="xl">
        {editing && parsed && (
          <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-gold/50 bg-linear-to-r from-sand to-orange-50 px-4 py-3 text-sm text-sandalwood sm:col-span-2" aria-live="polite">
              <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wider text-gold-deep uppercase">
                <BadgePercent className="h-3.5 w-3.5" aria-hidden /> Summary
              </p>
              <p className="mt-0.5 font-semibold">{adminOfferSummary(parsed)}</p>
            </div>

            <div>
              <label htmlFor="of-title" className="label">
                Title <span className="font-normal text-muted">(shown to devotees)</span>
              </label>
              <input id="of-title" className="input" maxLength={80} value={editing.draft.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Karthika Masam special" />
            </div>
            <div>
              <label htmlFor="of-code" className="label">
                Code {editing.draft.auto_apply && <span className="font-normal text-muted">(optional for automatic offers)</span>}
              </label>
              <input
                id="of-code"
                className="input font-mono uppercase tracking-wider"
                maxLength={24}
                value={editing.draft.code}
                onChange={(e) => set('code', e.target.value.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase())}
                placeholder="DIWALI10"
              />
              <p className="hint">3–24 characters: A–Z, 0–9, “_” and “-”.</p>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="of-desc" className="label">
                Description <span className="font-normal text-muted">(optional)</span>
              </label>
              <textarea id="of-desc" rows={2} maxLength={300} className="input" value={editing.draft.description} onChange={(e) => set('description', e.target.value)} />
            </div>
            <div className="sm:col-span-2">
              <TranslationFields idPrefix="of-tr" fields={OFFER_TR_FIELDS} value={editing.draft.tr} onChange={(tr) => set('tr', tr)} />
            </div>

            <fieldset className="sm:col-span-2">
              <legend className="label">Discount</legend>
              <div className="flex flex-wrap items-end gap-3">
                <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1" role="radiogroup" aria-label="Discount type">
                  {(['PERCENT', 'FLAT'] as const).map((tp) => (
                    <button
                      key={tp}
                      type="button"
                      role="radio"
                      aria-checked={editing.draft.discount_type === tp}
                      onClick={() => set('discount_type', tp)}
                      className={cn('rounded-full px-4 py-1.5 text-sm font-semibold', editing.draft.discount_type === tp ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft')}
                    >
                      {tp === 'PERCENT' ? '% off' : '₹ off'}
                    </button>
                  ))}
                </div>
                <div className="w-32">
                  <label htmlFor="of-val" className="sr-only">
                    Discount value
                  </label>
                  <div className="flex">
                    {editing.draft.discount_type === 'FLAT' && <span className="inline-flex items-center rounded-l-xl border border-r-0 border-line bg-sand px-3 font-semibold">₹</span>}
                    <input
                      id="of-val"
                      inputMode="numeric"
                      className={cn('input', editing.draft.discount_type === 'FLAT' ? 'rounded-l-none' : 'rounded-r-none')}
                      value={editing.draft.discount_value}
                      onChange={(e) => set('discount_value', e.target.value.replace(/\D/g, '').slice(0, 6))}
                    />
                    {editing.draft.discount_type === 'PERCENT' && <span className="inline-flex items-center rounded-r-xl border border-l-0 border-line bg-sand px-3 font-semibold">%</span>}
                  </div>
                </div>
                {editing.draft.discount_type === 'PERCENT' && (
                  <div className="w-44">
                    <label htmlFor="of-max" className="label">
                      Max discount (₹) <span className="font-normal text-muted">opt.</span>
                    </label>
                    <input id="of-max" inputMode="numeric" className="input" value={editing.draft.max_discount} onChange={(e) => set('max_discount', e.target.value.replace(/\D/g, '').slice(0, 7))} />
                  </div>
                )}
                <div className="w-44">
                  <label htmlFor="of-min" className="label">
                    Minimum order (₹)
                  </label>
                  <input id="of-min" inputMode="numeric" className="input" value={editing.draft.min_order_amount} onChange={(e) => set('min_order_amount', e.target.value.replace(/\D/g, '').slice(0, 7))} />
                </div>
              </div>
              <p className="hint">Bookings: the minimum and % apply to the booking total (Dakshina + kit + platform fee). Samagri: to the items subtotal (not delivery).</p>
            </fieldset>

            <fieldset className="sm:col-span-2">
              <legend className="label">Applies to</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Scope">
                {(['ANY', 'BOOKING', 'SAMAGRI'] as const).map((s) => (
                  <button key={s} type="button" role="radio" aria-checked={editing.draft.scope === s} className="chip text-xs" data-active={editing.draft.scope === s} onClick={() => set('scope', s)}>
                    {SCOPE_LABEL[s]}
                  </button>
                ))}
              </div>
            </fieldset>

            <div>
              <p className="label">
                Poojas <span className="font-normal text-muted">({editing.draft.pooja_ids.length ? `${editing.draft.pooja_ids.length} selected` : 'all poojas'})</span>
              </p>
              <PickList
                idPrefix="of-pj"
                query={poojaQ}
                onQuery={setPoojaQ}
                placeholder="Filter poojas"
                options={filteredPoojas.map((p) => ({ id: p.id, label: p.name, sub: p.is_active ? null : 'inactive' }))}
                selected={editing.draft.pooja_ids}
                onToggle={(id) => set('pooja_ids', toggleIn(editing.draft.pooja_ids, id))}
                onClear={() => set('pooja_ids', [])}
              />
              <p className="hint">Leave empty for every pooja. For Samagri orders this means the pooja the items were bought for.</p>
            </div>
            <div>
              <p className="label">
                Samagri items{' '}
                <span className="font-normal text-muted">({editing.draft.scope === 'BOOKING' ? 'not used for bookings-only' : editing.draft.item_ids.length ? `${editing.draft.item_ids.length} selected` : 'whole order'})</span>
              </p>
              <PickList
                idPrefix="of-it"
                query={itemQ}
                onQuery={setItemQ}
                placeholder="Filter items"
                disabled={editing.draft.scope === 'BOOKING'}
                options={filteredItems.map((i) => ({ id: i.id, label: i.name, sub: `${i.category} · ${formatINR(i.price)}` }))}
                selected={editing.draft.item_ids}
                onToggle={(id) => set('item_ids', toggleIn(editing.draft.item_ids, id))}
                onClear={() => set('item_ids', [])}
              />
              <p className="hint">Leave empty to discount the whole order; otherwise only these items’ lines are discounted.</p>
            </div>

            <div>
              <label htmlFor="of-start" className="label">
                Starts <span className="font-normal text-muted">(IST, optional)</span>
              </label>
              <input id="of-start" type="datetime-local" className="input" value={editing.draft.starts_at} onChange={(e) => set('starts_at', e.target.value)} />
            </div>
            <div>
              <label htmlFor="of-end" className="label">
                Ends <span className="font-normal text-muted">(IST, optional)</span>
              </label>
              <input id="of-end" type="datetime-local" className="input" value={editing.draft.ends_at} onChange={(e) => set('ends_at', e.target.value)} />
            </div>
            <div>
              <label htmlFor="of-limit" className="label">
                Total uses <span className="font-normal text-muted">(empty = unlimited)</span>
              </label>
              <input id="of-limit" inputMode="numeric" className="input" value={editing.draft.usage_limit} onChange={(e) => set('usage_limit', e.target.value.replace(/\D/g, '').slice(0, 7))} />
            </div>
            <div>
              <label htmlFor="of-per" className="label">
                Uses per devotee
              </label>
              <input id="of-per" inputMode="numeric" className="input" value={editing.draft.per_user_limit} onChange={(e) => set('per_user_limit', e.target.value.replace(/\D/g, '').slice(0, 3))} />
            </div>

            <div className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
              {(
                [
                  ['auto_apply', 'Apply automatically', 'Used without a code when it’s the best offer that fits the order.'],
                  ['first_order_only', 'First booking / order only', 'Only for devotees with no earlier booking or paid Samagri order.'],
                  ['is_public', 'Show publicly', 'Listed as “Offers for you” on the home, pooja and checkout pages. Hidden codes still work when typed.'],
                  ['is_active', 'Active', 'Turn off to pause the offer without deleting it.'],
                ] as const
              ).map(([k, label, hint]) => (
                <label key={k} className="flex cursor-pointer items-start gap-2 rounded-xl border border-line bg-white/70 p-3 text-sm">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-saffron" checked={editing.draft[k]} onChange={(e) => set(k, e.target.checked)} />
                  <span>
                    <span className="block font-semibold text-sandalwood">{label}</span>
                    <span className="block text-xs text-muted">{hint}</span>
                  </span>
                </label>
              ))}
            </div>

            {error && (
              <div className="sm:col-span-2">
                <Alert tone="error">{error}</Alert>
              </div>
            )}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="btn-ghost" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy === 'save'}>
                {busy === 'save' ? <Spinner label="Saving…" /> : editing.id ? 'Save offer' : 'Create offer'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Usage */}
      <Modal open={!!usageOf} onClose={() => setUsageOf(null)} title={usageOf ? `Usage · ${usageOf.title}` : 'Usage'} size="lg">
        {usageOf && (
          <div>
            <p className="text-sm text-sandalwood-soft">
              {statsBy.get(usageOf.id)?.uses ?? 0} use{statsBy.get(usageOf.id)?.uses === 1 ? '' : 's'} · {formatINR(statsBy.get(usageOf.id)?.discount_total ?? 0)} given away. Cancelled
              bookings and orders give their use back.
            </p>
            {usageRows === null ? (
              <p className="py-8 text-center text-sm text-muted">
                <Spinner label="Loading…" />
              </p>
            ) : usageRows.error ? (
              <Alert tone="error" className="mt-3">
                {usageRows.error}
              </Alert>
            ) : usageRows.rows && usageRows.rows.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-sm text-muted">Not used yet.</p>
            ) : (
              <div className="card mt-4 overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
                    <tr>
                      <th className="px-4 py-2.5">When</th>
                      <th className="px-4 py-2.5">Devotee</th>
                      <th className="px-4 py-2.5">On</th>
                      <th className="px-4 py-2.5 text-right">Discount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {usageRows.rows?.map((r) => (
                      <tr key={r.id} className={r.released_at ? 'text-muted' : ''}>
                        <td className="px-4 py-2 text-xs whitespace-nowrap">{formatDateTimeIST(r.created_at)}</td>
                        <td className="px-4 py-2">
                          {r.profiles?.full_name ?? '—'}
                          <span className="block text-xs text-muted">{r.profiles?.email}</span>
                        </td>
                        <td className="px-4 py-2 text-xs">
                          {r.bookings ? (
                            <Link href={`/admin/bookings/${r.bookings.id}`} className="font-mono text-saffron hover:underline">
                              {r.bookings.booking_code}
                            </Link>
                          ) : r.samagri_orders ? (
                            <Link href="/admin/orders?status=ALL" className="font-mono text-saffron hover:underline">
                              {r.samagri_orders.order_code}
                            </Link>
                          ) : (
                            '—'
                          )}
                          <span className="block text-muted">{r.released_at ? `Cancelled · use returned ${formatDateTimeIST(r.released_at)}` : (r.bookings?.status ?? r.samagri_orders?.status ?? '').replace(/_/g, ' ').toLowerCase()}</span>
                        </td>
                        <td className={cn('px-4 py-2 text-right font-semibold', r.released_at && 'line-through')}>{formatINR(r.discount_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function PickList({
  idPrefix,
  query,
  onQuery,
  placeholder,
  options,
  selected,
  onToggle,
  onClear,
  disabled,
}: {
  idPrefix: string;
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  options: { id: string; label: string; sub: string | null }[];
  selected: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
  disabled?: boolean;
}) {
  return (
    <div className={cn('rounded-xl border border-line bg-white/80', disabled && 'pointer-events-none opacity-50')}>
      <div className="flex items-center gap-2 border-b border-line px-2 py-1.5">
        <Search className="h-4 w-4 shrink-0 text-muted" aria-hidden />
        <label htmlFor={`${idPrefix}-q`} className="sr-only">
          {placeholder}
        </label>
        <input id={`${idPrefix}-q`} className="min-w-0 flex-1 bg-transparent py-1 text-sm focus:outline-none" placeholder={placeholder} value={query} onChange={(e) => onQuery(e.target.value)} disabled={disabled} />
        {selected.length > 0 && (
          <button type="button" className="text-xs font-semibold text-saffron hover:underline" onClick={onClear}>
            Clear
          </button>
        )}
      </div>
      <ul className="max-h-48 overflow-y-auto py-1">
        {options.map((o) => (
          <li key={o.id}>
            <label className="flex cursor-pointer items-center gap-2 px-3 py-1 text-sm hover:bg-sand/50">
              <input type="checkbox" className="h-4 w-4 accent-saffron" checked={selected.includes(o.id)} onChange={() => onToggle(o.id)} disabled={disabled} />
              <span className="min-w-0 truncate">{o.label}</span>
              {o.sub && <span className="ml-auto shrink-0 text-[11px] text-muted">{o.sub}</span>}
            </label>
          </li>
        ))}
        {options.length === 0 && <li className="px-3 py-2 text-xs text-muted">No matches.</li>}
      </ul>
    </div>
  );
}
