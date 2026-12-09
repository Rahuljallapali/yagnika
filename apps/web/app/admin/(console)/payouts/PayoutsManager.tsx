'use client';

import Link from 'next/link';
import { KycPanel } from '../_ui/KycPanel';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Info, Plus } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, type PayoutDirection, type PayoutMethod, type PriestBalance, type PriestKyc, type PriestPayout } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

export type PayoutRow = { priests: { full_name: string } | null; creator: { full_name: string | null; email: string | null } | null };

const METHODS: { v: PayoutMethod; l: string }[] = [
  { v: 'UPI', l: 'UPI' },
  { v: 'BANK', l: 'Bank transfer' },
  { v: 'CASH', l: 'Cash' },
  { v: 'OTHER', l: 'Other' },
];
const DIRECTION_LABEL: Record<PayoutDirection, string> = { TO_PRIEST: 'Paid to Pandit', FROM_PRIEST: 'Received from Pandit' };

type Draft = { priestId: string; direction: PayoutDirection; amount: string; method: PayoutMethod; reference: string; note: string };

export function PayoutsManager({
  balances,
  payouts,
  priests,
  kycs,
  recordFor,
}: {
  balances: PriestBalance[];
  payouts: (PriestPayout & PayoutRow)[];
  priests: { id: string; full_name: string; base_city: string }[];
  /** Pandits' payout accounts (bank / UPI) to pay to */
  kycs: PriestKyc[];
  /** Open the "Record payout" dialog for this Pandit (link from their detail page) */
  recordFor: string | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft | null>(() => {
    if (!recordFor || !priests.some((p) => p.id === recordFor)) return null;
    const b = balances.find((x) => x.priest_id === recordFor);
    return {
      priestId: recordFor,
      direction: b && b.balance < 0 ? 'FROM_PRIEST' : 'TO_PRIEST',
      amount: b && b.balance !== 0 ? String(Math.abs(b.balance)) : '',
      method: 'UPI',
      reference: '',
      note: '',
    };
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [historyFor, setHistoryFor] = useState('');

  const totals = useMemo(
    () => ({
      owed: balances.filter((b) => b.balance > 0).reduce((n, b) => n + b.balance, 0),
      owing: balances.filter((b) => b.balance < 0).reduce((n, b) => n - b.balance, 0),
      paid: balances.reduce((n, b) => n + b.paid_to_priest, 0),
    }),
    [balances],
  );
  const shownPayouts = historyFor ? payouts.filter((p) => p.priest_id === historyFor) : payouts;

  function start(b?: PriestBalance) {
    setError(null);
    setDraft({
      priestId: b?.priest_id ?? '',
      direction: b && b.balance < 0 ? 'FROM_PRIEST' : 'TO_PRIEST',
      amount: b && b.balance !== 0 ? String(Math.abs(b.balance)) : '',
      method: 'UPI',
      reference: '',
      note: '',
    });
  }

  async function save() {
    if (!draft) return;
    const amount = Number(draft.amount);
    if (!draft.priestId) return setError('Choose the Pandit.');
    if (!Number.isInteger(amount) || amount <= 0) return setError('Enter the amount in whole rupees.');
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('admin_record_payout', {
      p_priest_id: draft.priestId,
      p_amount: amount,
      p_method: draft.method,
      p_direction: draft.direction,
      p_reference: draft.reference.trim() || null,
      p_note: draft.note.trim() || null,
    });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    const name = priests.find((p) => p.id === draft.priestId)?.full_name ?? 'Pandit';
    setNotice(`${DIRECTION_LABEL[draft.direction]}: ${formatINR(amount)} — ${name}.`);
    setDraft(null);
    router.refresh();
  }

  const current = draft ? balances.find((b) => b.priest_id === draft.priestId) : undefined;

  return (
    <div>
      <div className="mt-6 flex gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
        <div className="space-y-1">
          <p>
            <strong>Earned</strong> = Dakshina + tips on completed bookings. <strong>Cash collected</strong> = cash the Pandit took from devotees on those bookings (it
            includes Yagnika’s share — kit and platform fee).
          </p>
          <p>
            <strong>Balance = Earned − Cash collected − Paid to Pandit + Received from Pandit.</strong> Positive: Yagnika owes the Pandit. Negative: the Pandit owes
            Yagnika (they collected more cash than their share).
          </p>
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="card px-4 py-3">
          <dt className="text-xs font-semibold text-muted">Owed to Pandits</dt>
          <dd className="mt-1 font-heading text-xl font-bold text-success">{formatINR(totals.owed)}</dd>
        </div>
        <div className="card px-4 py-3">
          <dt className="text-xs font-semibold text-muted">Owed by Pandits</dt>
          <dd className="mt-1 font-heading text-xl font-bold text-danger">{formatINR(totals.owing)}</dd>
        </div>
        <div className="card px-4 py-3">
          <dt className="text-xs font-semibold text-muted">Paid out so far</dt>
          <dd className="mt-1 font-heading text-xl font-bold text-sandalwood">{formatINR(totals.paid)}</dd>
        </div>
      </dl>

      {notice && (
        <Alert tone="success" className="mt-4">
          {notice}
        </Alert>
      )}

      <section aria-labelledby="bal-h" className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="bal-h" className="text-xl font-bold">
            Balances
          </h2>
          <button type="button" className="btn-primary btn-sm" onClick={() => start()}>
            <Plus className="h-4 w-4" aria-hidden /> Record payout
          </button>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Pandit</th>
                <th className="px-4 py-3 text-right">Completed</th>
                <th className="px-4 py-3 text-right">Earned</th>
                <th className="px-4 py-3 text-right">Cash collected</th>
                <th className="px-4 py-3 text-right">Paid to</th>
                <th className="px-4 py-3 text-right">Received from</th>
                <th className="px-4 py-3 text-right">Balance</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {balances.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-muted">
                    No Pandit has completed a booking yet.
                  </td>
                </tr>
              )}
              {balances.map((b) => (
                <tr key={b.priest_id} className="hover:bg-sand/30">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/pandits/${b.priest_id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                      {b.full_name}
                    </Link>
                    {b.last_payout_at && <span className="block text-xs text-muted">Last settled {formatDateTimeIST(b.last_payout_at)}</span>}
                  </td>
                  <td className="px-4 py-2.5 text-right">{b.completed_bookings}</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(b.earned)}</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(b.cash_collected)}</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(b.paid_to_priest)}</td>
                  <td className="px-4 py-2.5 text-right">{formatINR(b.received_from_priest)}</td>
                  <td className={cn('px-4 py-2.5 text-right font-heading font-bold', b.balance > 0 ? 'text-success' : b.balance < 0 ? 'text-danger' : 'text-muted')}>
                    {b.balance < 0 ? `− ${formatINR(-b.balance)}` : formatINR(b.balance)}
                    <span className="block font-sans text-[11px] font-normal text-muted">{b.balance > 0 ? 'Yagnika owes' : b.balance < 0 ? 'Pandit owes' : 'Settled'}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <button type="button" className={b.balance !== 0 ? 'btn-outline btn-sm' : 'btn-ghost btn-sm'} onClick={() => start(b)}>
                      {b.balance > 0 ? 'Pay' : b.balance < 0 ? 'Record receipt' : 'Record'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="ph-h" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="ph-h" className="text-xl font-bold">
            Payout history
          </h2>
          <div>
            <label htmlFor="ph-p" className="sr-only">
              Pandit
            </label>
            <select id="ph-p" className="input w-auto" value={historyFor} onChange={(e) => setHistoryFor(e.target.value)}>
              <option value="">All Pandits</option>
              {priests.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Pandit</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3">Reference / note</th>
                <th className="px-4 py-3">Recorded by</th>
                <th className="px-4 py-3 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shownPayouts.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-muted">
                    No payouts recorded.
                  </td>
                </tr>
              )}
              {shownPayouts.map((p) => {
                const toPriest = p.direction === 'TO_PRIEST';
                return (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 text-xs whitespace-nowrap">{formatDateTimeIST(p.paid_at)}</td>
                    <td className="px-4 py-2.5 font-medium text-sandalwood">{p.priests?.full_name ?? '—'}</td>
                    <td className="px-4 py-2.5">
                      <span className={cn('inline-flex items-center gap-1 font-semibold', toPriest ? 'text-success' : 'text-saffron-dark')}>
                        {toPriest ? <ArrowUpRight className="h-4 w-4" aria-hidden /> : <ArrowDownLeft className="h-4 w-4" aria-hidden />}
                        {DIRECTION_LABEL[p.direction]}
                      </span>
                    </td>
                    <td className="px-4 py-2.5">{METHODS.find((m) => m.v === p.method)?.l ?? p.method}</td>
                    <td className="max-w-64 px-4 py-2.5 text-xs">
                      {p.reference && <span className="block font-mono">{p.reference}</span>}
                      {p.note && <span className="block text-muted">{p.note}</span>}
                      {!p.reference && !p.note && '—'}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-muted">{p.creator?.full_name ?? p.creator?.email ?? '—'}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{formatINR(p.amount)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={!!draft}
        onClose={() => setDraft(null)}
        title="Record payout"
        size="md"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDraft(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" onClick={save} disabled={busy}>
              {busy && <Spinner />} Record {draft && Number(draft.amount) > 0 ? formatINR(Number(draft.amount)) : ''}
            </button>
          </>
        }
      >
        {draft && (
          <div className="space-y-4 text-sm">
            <div>
              <label htmlFor="po-p" className="label">
                Pandit
              </label>
              <select id="po-p" className="input" value={draft.priestId} onChange={(e) => setDraft({ ...draft, priestId: e.target.value })}>
                <option value="">Choose…</option>
                {priests.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} · {p.base_city}
                  </option>
                ))}
              </select>
              {current && (
                <p className={cn('hint', current.balance > 0 ? 'text-success' : current.balance < 0 ? 'text-danger' : '')}>
                  Current balance: {current.balance > 0 ? `Yagnika owes ${formatINR(current.balance)}` : current.balance < 0 ? `Pandit owes ${formatINR(-current.balance)}` : 'settled'}
                </p>
              )}
            </div>
            {draft.priestId && draft.direction === 'TO_PRIEST' && (
              <div>
                <p className="label">Pay to</p>
                <KycPanel kyc={kycs.find((k) => k.priest_id === draft.priestId) ?? null} compact />
              </div>
            )}
            <fieldset>
              <legend className="label">Direction</legend>
              <div className="grid grid-cols-2 gap-2">
                {(['TO_PRIEST', 'FROM_PRIEST'] as const).map((d) => (
                  <label key={d} className={cn('flex cursor-pointer items-center gap-2 rounded-xl border-2 bg-white/80 p-3', draft.direction === d ? 'border-saffron' : 'border-line hover:border-gold')}>
                    <input type="radio" name="po-dir" className="accent-saffron" checked={draft.direction === d} onChange={() => setDraft({ ...draft, direction: d })} />
                    <span className="font-semibold text-sandalwood">{DIRECTION_LABEL[d]}</span>
                  </label>
                ))}
              </div>
              <p className="hint">“Received from Pandit” is for when a Pandit hands Yagnika its share of cash they collected.</p>
            </fieldset>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="po-amt" className="label">
                  Amount (₹)
                </label>
                <input id="po-amt" inputMode="numeric" className="input" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value.replace(/\D/g, '').slice(0, 8) })} />
              </div>
              <div>
                <label htmlFor="po-m" className="label">
                  Method
                </label>
                <select id="po-m" className="input" value={draft.method} onChange={(e) => setDraft({ ...draft, method: e.target.value as PayoutMethod })}>
                  {METHODS.map((m) => (
                    <option key={m.v} value={m.v}>
                      {m.l}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="po-ref" className="label">
                Reference <span className="font-normal text-muted">(UTR / transaction id, optional)</span>
              </label>
              <input id="po-ref" className="input" maxLength={120} value={draft.reference} onChange={(e) => setDraft({ ...draft, reference: e.target.value })} />
            </div>
            <div>
              <label htmlFor="po-note" className="label">
                Note <span className="font-normal text-muted">(optional — the Pandit sees it)</span>
              </label>
              <textarea id="po-note" rows={2} maxLength={500} className="input" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
