'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ClipboardList, History, Info, Minus, PackagePlus, Search } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, type SamagriItem, type SamagriStockMovement } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { SamagriImage } from '@/components/media/SamagriImage';
import { MOVEMENT_SELECT, stockState, type StockState } from './movements';

export type MovementRow = SamagriStockMovement & {
  samagri_items: { name: string; slug: string; category: string; image_url: string | null } | null;
  samagri_orders: { id: string; order_code: string; booking_id: string | null } | null;
  actor: { full_name: string | null; email: string | null } | null;
};

type Filter = 'all' | 'tracked' | 'low' | 'out' | 'untracked';

const STATE_BADGE: Record<StockState, { tone: 'done' | 'waiting' | 'cancelled' | 'neutral' | 'live'; label: string }> = {
  ok: { tone: 'done', label: 'In stock' },
  low: { tone: 'waiting', label: 'Low' },
  out: { tone: 'cancelled', label: 'Out of stock' },
  oversold: { tone: 'live', label: 'Oversold' },
  untracked: { tone: 'neutral', label: 'Not tracked' },
};

type Dialog = { kind: 'adjust' | 'count' | 'history'; item: SamagriItem } | null;

export function StockManager({
  items,
  categories,
  movements,
  initialFilter,
  focusItemId,
}: {
  items: SamagriItem[];
  categories: string[];
  movements: MovementRow[];
  initialFilter: Filter;
  focusItemId: string | null;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>(initialFilter);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [dialog, setDialog] = useState<Dialog>(() => {
    const focus = focusItemId ? items.find((i) => i.id === focusItemId) : null;
    return focus ? { kind: 'history', item: focus } : null;
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<number | null>(null);

  // adjust
  const [mode, setMode] = useState<'receive' | 'writeoff'>('receive');
  const [qty, setQty] = useState('');
  const [reason, setReason] = useState('');
  // count
  const [track, setTrack] = useState(true);
  const [count, setCount] = useState('');
  const [low, setLow] = useState('');
  // history
  const [history, setHistory] = useState<{ itemId: string; rows: MovementRow[] | null } | null>(null);

  // Stock moves whenever orders are placed / paid / cancelled — keep the page live.
  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('admin-stock')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'samagri_items' }, () => {
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => router.refresh(), 500);
      })
      .subscribe();
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
      void supabase.removeChannel(channel);
    };
  }, [router]);

  const historyItemId = dialog?.kind === 'history' ? dialog.item.id : null;
  useEffect(() => {
    if (!historyItemId) return;
    let cancelled = false;
    createClient()
      .from('samagri_stock_movements')
      .select(MOVEMENT_SELECT)
      .eq('samagri_item_id', historyItemId)
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err) setError(friendlyError(err));
        setHistory({ itemId: historyItemId, rows: (data ?? []) as unknown as MovementRow[] });
      });
    return () => {
      cancelled = true;
    };
  }, [historyItemId]);
  const historyRows = history && history.itemId === historyItemId ? history.rows : null;

  const counts = useMemo(() => {
    const c = { all: items.length, tracked: 0, low: 0, out: 0, untracked: 0 };
    for (const i of items) {
      const s = stockState(i);
      if (s === 'untracked') c.untracked++;
      else c.tracked++;
      if (s === 'low') c.low++;
      if (s === 'out' || s === 'oversold') c.out++;
    }
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    return items.filter((i) => {
      const s = stockState(i);
      if (filter === 'tracked' && s === 'untracked') return false;
      if (filter === 'untracked' && s !== 'untracked') return false;
      if (filter === 'low' && s !== 'low') return false;
      if (filter === 'out' && s !== 'out' && s !== 'oversold') return false;
      if (cat && i.category !== cat) return false;
      return !t || `${i.name} ${i.name_hindi ?? ''} ${i.slug}`.toLowerCase().includes(t);
    });
  }, [items, filter, q, cat]);

  function open(kind: 'adjust' | 'count' | 'history', item: SamagriItem) {
    setError(null);
    setReason('');
    setQty('');
    setMode('receive');
    setTrack(true);
    setCount(String(Math.max(0, item.stock_qty)));
    setLow(String(item.low_stock_at));
    setDialog({ kind, item });
  }

  function finished(text: string) {
    setDialog(null);
    setNotice(text);
    router.refresh();
  }

  async function adjust() {
    if (!dialog) return;
    const n = Number(qty);
    if (!Number.isInteger(n) || n <= 0 || n > 100000) return setError('Enter a whole number of packs (1 or more).');
    const delta = mode === 'receive' ? n : -n;
    setBusy('adjust');
    setError(null);
    const { data, error: err } = await createClient().rpc('admin_adjust_stock', { p_item_id: dialog.item.id, p_delta: delta, p_reason: reason.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    finished(`${dialog.item.name}: ${mode === 'receive' ? `received ${n}` : `wrote off ${n}`} — ${(data as SamagriItem).stock_qty} on hand.`);
  }

  async function saveCount() {
    if (!dialog) return;
    const n = Number(count);
    const l = Number(low);
    if (track && (!Number.isInteger(n) || n < 0 || n > 1000000)) return setError('Enter the number of packs on the shelf (0 or more).');
    if (!Number.isInteger(l) || l < 0 || l > 100000) return setError('The low-stock level must be a whole number (0 or more).');
    setBusy('count');
    setError(null);
    const { error: err } = await createClient().rpc('admin_set_stock', {
      p_item_id: dialog.item.id,
      p_track_stock: track,
      p_stock_qty: track ? n : dialog.item.stock_qty,
      p_low_stock_at: l,
      p_reason: reason.trim() || null,
    });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    finished(track ? `${dialog.item.name}: ${n} on hand (alert at ${l}).` : `${dialog.item.name}: stock tracking turned off — always available.`);
  }

  async function toggleTrack(item: SamagriItem) {
    setBusy(item.id);
    setNotice(null);
    const on = !item.track_stock;
    const { error: err } = await createClient().rpc('admin_set_stock', {
      p_item_id: item.id,
      p_track_stock: on,
      p_stock_qty: item.stock_qty,
      p_low_stock_at: item.low_stock_at,
      p_reason: on ? 'Tracking turned on' : 'Tracking turned off',
    });
    setBusy(null);
    if (err) return setNotice(friendlyError(err));
    setNotice(on ? `${item.name}: stock tracking on — ${item.stock_qty} on hand. Use “Stock count” to set the real number.` : `${item.name}: tracking off — always available.`);
    router.refresh();
  }

  const tabs: { v: Filter; l: string; n: number; alert?: boolean }[] = [
    { v: 'all', l: 'All items', n: counts.all },
    { v: 'tracked', l: 'Tracked', n: counts.tracked },
    { v: 'low', l: 'Low', n: counts.low, alert: counts.low > 0 },
    { v: 'out', l: 'Out / oversold', n: counts.out, alert: counts.out > 0 },
    { v: 'untracked', l: 'Not tracked', n: counts.untracked },
  ];

  return (
    <div>
      <div className="mt-6 flex gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
        <div className="space-y-1">
          <p>
            <strong>How stock moves:</strong> a with-Pandit kit leaves stock when the booking is made; a home-delivery order leaves stock when it is paid. Cancelling a placed
            order or a booking with a kit puts the packs back. Every change is logged below.
          </p>
          <p>
            Devotees can’t buy more than is on hand; “Only N left” shows at or below the low-stock level. A negative count (oversold) means more was sold than you had —
            receive stock or do a stock count to fix it.
          </p>
        </div>
      </div>

      <nav aria-label="Stock filter" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button key={t.v} type="button" className="chip text-xs" aria-pressed={filter === t.v} onClick={() => setFilter(t.v)}>
            {t.l}
            <span className={cn('rounded-full px-1.5 text-[10px] font-bold', filter === t.v ? 'bg-white/25' : t.alert ? 'bg-danger text-white' : 'bg-sand')}>{t.n}</span>
          </button>
        ))}
      </nav>
      <div className="mt-3 flex flex-wrap gap-3">
        <div className="relative min-w-60 flex-1">
          <label htmlFor="st-q" className="sr-only">
            Search items
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input id="st-q" className="input pl-10" placeholder="Search items" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <label htmlFor="st-cat" className="sr-only">
          Category
        </label>
        <select id="st-cat" className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      {notice && (
        <Alert tone="success" className="mt-3">
          {notice}
        </Alert>
      )}

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[960px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Item</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3 text-right">Price</th>
              <th className="px-4 py-3">Track</th>
              <th className="px-4 py-3 text-right">On hand</th>
              <th className="px-4 py-3 text-right">Alert at</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-muted">
                  No items match.
                </td>
              </tr>
            )}
            {filtered.map((i) => {
              const s = stockState(i);
              return (
                <tr key={i.id} className={cn('hover:bg-sand/30', (s === 'out' || s === 'oversold') && 'bg-red-50/50', s === 'low' && 'bg-amber-50/50', !i.is_available && 'text-muted')}>
                  <td className="px-4 py-2.5">
                    <div className="flex min-w-48 items-center gap-3">
                      <SamagriImage item={i} alt="" size={40} />
                      <div className="min-w-0">
                        <span className="font-semibold text-sandalwood">{i.name}</span>
                        <span className="block text-xs text-muted">
                          {i.pack_label}
                          {!i.is_available && ' · not on sale'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="max-w-36 px-4 py-2.5 text-xs">{i.category}</td>
                  <td className="px-4 py-2.5 text-right">{i.price > 0 ? formatINR(i.price) : <span className="text-muted">—</span>}</td>
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={i.track_stock}
                      aria-label={`Track stock for ${i.name}`}
                      onClick={() => toggleTrack(i)}
                      disabled={busy !== null}
                      className={cn('relative h-5 w-9 rounded-full transition disabled:opacity-60', i.track_stock ? 'bg-success' : 'bg-stone-300')}
                    >
                      <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', i.track_stock ? 'left-[18px]' : 'left-0.5')} />
                    </button>
                  </td>
                  <td className={cn('px-4 py-2.5 text-right font-heading text-base font-bold', s === 'oversold' || s === 'out' ? 'text-danger' : s === 'low' ? 'text-amber-700' : 'text-sandalwood')}>
                    {i.track_stock ? i.stock_qty : '∞'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-xs">{i.track_stock ? i.low_stock_at : '—'}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    <StatusBadge tone={STATE_BADGE[s].tone}>{STATE_BADGE[s].label}</StatusBadge>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex justify-end gap-1 whitespace-nowrap">
                      <button type="button" className="btn-ghost btn-sm" onClick={() => open('adjust', i)} title="Receive stock or write it off">
                        <PackagePlus className="h-3.5 w-3.5" aria-hidden /> Adjust
                      </button>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => open('count', i)} title="Stock-take: set the exact count">
                        <ClipboardList className="h-3.5 w-3.5" aria-hidden /> Count
                      </button>
                      <button type="button" className="btn-ghost btn-sm !px-2" onClick={() => open('history', i)} aria-label={`History of ${i.name}`}>
                        <History className="h-4 w-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <section aria-labelledby="mv-h" className="mt-10">
        <h2 id="mv-h" className="text-xl font-bold">
          Recent stock movements
        </h2>
        <MovementTable rows={movements} showItem />
      </section>

      {/* Receive / write off */}
      <Modal
        open={dialog?.kind === 'adjust'}
        onClose={() => setDialog(null)}
        title={dialog ? `Receive or write off · ${dialog.item.name}` : ''}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className={mode === 'receive' ? 'btn-primary' : 'btn-secondary'} onClick={adjust} disabled={busy !== null}>
              {busy === 'adjust' ? <Spinner /> : mode === 'receive' ? <PackagePlus className="h-4 w-4" aria-hidden /> : <Minus className="h-4 w-4" aria-hidden />}
              {mode === 'receive' ? 'Add to stock' : 'Write off'}
            </button>
          </>
        }
      >
        {dialog && (
          <div className="space-y-4 text-sm">
            <p className="text-sandalwood-soft">
              Currently {dialog.item.track_stock ? <strong>{dialog.item.stock_qty} on hand</strong> : 'not tracked'}.
              {!dialog.item.track_stock && ' Recording a movement turns tracking on (starting from the current count).'}
            </p>
            <div className="grid grid-cols-2 gap-1 rounded-full bg-sand p-1" role="radiogroup" aria-label="Movement">
              {(['receive', 'writeoff'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => setMode(m)}
                  className={cn('rounded-full py-2 text-sm font-semibold', mode === m ? 'bg-white text-vermilion shadow' : 'text-sandalwood-soft')}
                >
                  {m === 'receive' ? 'Received' : 'Write off'}
                </button>
              ))}
            </div>
            <div>
              <label htmlFor="adj-qty" className="label">
                Packs
              </label>
              <input id="adj-qty" inputMode="numeric" className="input" value={qty} onChange={(e) => setQty(e.target.value.replace(/\D/g, '').slice(0, 6))} autoFocus />
              {qty && Number(qty) > 0 && (
                <p className="hint">
                  New count: {dialog.item.stock_qty + (mode === 'receive' ? Number(qty) : -Number(qty))}
                </p>
              )}
            </div>
            <div>
              <label htmlFor="adj-reason" className="label">
                Reason <span className="font-normal text-muted">(optional)</span>
              </label>
              <input
                id="adj-reason"
                className="input"
                maxLength={200}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={mode === 'receive' ? 'e.g. Supplier delivery, invoice 1123' : 'e.g. Damaged in storage'}
              />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}
      </Modal>

      {/* Stock count */}
      <Modal
        open={dialog?.kind === 'count'}
        onClose={() => setDialog(null)}
        title={dialog ? `Stock count · ${dialog.item.name}` : ''}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={saveCount} disabled={busy !== null}>
              {busy === 'count' ? <Spinner /> : <ClipboardList className="h-4 w-4" aria-hidden />} Save count
            </button>
          </>
        }
      >
        {dialog && (
          <div className="space-y-4 text-sm">
            <label className="flex items-start gap-2 font-semibold text-sandalwood">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-saffron" checked={track} onChange={(e) => setTrack(e.target.checked)} />
              <span>
                Track stock for this item
                <span className="block text-xs font-normal text-muted">Off = always available to devotees (made to order).</span>
              </span>
            </label>
            {track && (
              <div>
                <label htmlFor="cnt-qty" className="label">
                  Packs on the shelf now
                </label>
                <input id="cnt-qty" inputMode="numeric" className="input" value={count} onChange={(e) => setCount(e.target.value.replace(/\D/g, '').slice(0, 7))} autoFocus />
                <p className="hint">Replaces the current figure ({dialog.item.stock_qty}); the difference is logged.</p>
              </div>
            )}
            <div>
              <label htmlFor="cnt-low" className="label">
                Low-stock alert at
              </label>
              <input id="cnt-low" inputMode="numeric" className="input" value={low} onChange={(e) => setLow(e.target.value.replace(/\D/g, '').slice(0, 6))} />
              <p className="hint">Shown as “Low” here and “Only N left” to devotees at or below this number.</p>
            </div>
            <div>
              <label htmlFor="cnt-reason" className="label">
                Note <span className="font-normal text-muted">(optional)</span>
              </label>
              <input id="cnt-reason" className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Stock count" />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}
      </Modal>

      {/* History */}
      <Modal open={dialog?.kind === 'history'} onClose={() => setDialog(null)} title={dialog ? `Stock history · ${dialog.item.name}` : ''} size="lg">
        {dialog && (
          <div>
            <p className="text-sm text-sandalwood-soft">
              {dialog.item.track_stock ? `${dialog.item.stock_qty} on hand now · alert at ${dialog.item.low_stock_at}` : 'Not tracked — always available.'}
            </p>
            {error && (
              <Alert tone="error" className="mt-3">
                {error}
              </Alert>
            )}
            {historyRows === null ? (
              <p className="py-8 text-center text-sm text-muted">
                <Spinner label="Loading history…" />
              </p>
            ) : (
              <MovementTable rows={historyRows} />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function MovementTable({ rows, showItem }: { rows: MovementRow[]; showItem?: boolean }) {
  if (rows.length === 0) return <p className="mt-4 rounded-2xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-sm text-muted">No stock movements yet.</p>;
  return (
    <div className="card mt-4 overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
          <tr>
            <th className="px-4 py-3">When</th>
            {showItem && <th className="px-4 py-3">Item</th>}
            <th className="px-4 py-3 text-right">Change</th>
            <th className="px-4 py-3 text-right">After</th>
            <th className="px-4 py-3">Reason</th>
            <th className="px-4 py-3">By</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-2 text-xs whitespace-nowrap">{formatDateTimeIST(m.created_at)}</td>
              {showItem && (
                <td className="px-4 py-2">
                  <span className="flex items-center gap-2">
                    {m.samagri_items && <SamagriImage item={m.samagri_items} alt="" size={28} className="!rounded-lg" />}
                    {m.samagri_items?.name ?? '—'}
                  </span>
                </td>
              )}
              <td className={cn('px-4 py-2 text-right font-semibold', m.delta > 0 ? 'text-success' : 'text-danger')}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
              <td className="px-4 py-2 text-right">{m.stock_after}</td>
              <td className="px-4 py-2">
                {m.reason}
                {m.samagri_orders && (
                  <span className="block text-xs">
                    {m.samagri_orders.booking_id ? (
                      <Link href={`/admin/bookings/${m.samagri_orders.booking_id}`} className="font-mono text-saffron hover:underline">
                        {m.samagri_orders.order_code}
                      </Link>
                    ) : (
                      <Link href="/admin/orders?status=ALL" className="font-mono text-saffron hover:underline">
                        {m.samagri_orders.order_code}
                      </Link>
                    )}
                  </span>
                )}
              </td>
              <td className="px-4 py-2 text-xs text-muted">{m.actor?.full_name ?? m.actor?.email ?? (m.order_id ? 'Order' : 'System')}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
