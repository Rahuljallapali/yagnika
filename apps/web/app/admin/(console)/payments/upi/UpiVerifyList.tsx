'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Check, CheckCircle2, Copy, XCircle } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, PAYMENT_PURPOSE_LABEL, type Payment } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { formatPhone } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui/Feedback';

export type UpiRow = Payment & {
  customer: { id: string; full_name: string | null; email: string | null; phone: string | null } | null;
  verifier: { full_name: string | null; email: string | null } | null;
  bookings: { id: string; booking_code: string } | null;
  samagri_orders: { id: string; order_code: string } | null;
};

function CopyUtr({ utr }: { utr: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className="font-mono font-semibold text-sandalwood select-all">{utr}</span>
      <button
        type="button"
        className="text-muted hover:text-saffron"
        aria-label={`Copy UTR ${utr}`}
        onClick={() =>
          void navigator.clipboard.writeText(utr).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          })
        }
      >
        {done ? <Check className="h-3.5 w-3.5 text-success" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
      </button>
    </span>
  );
}

function Ref({ r }: { r: UpiRow }) {
  if (r.bookings) {
    return (
      <Link href={`/admin/bookings/${r.bookings.id}`} className="font-mono text-saffron hover:underline">
        {r.bookings.booking_code}
      </Link>
    );
  }
  if (r.samagri_orders) {
    return (
      <Link href={`/admin/orders?q=${encodeURIComponent(r.samagri_orders.order_code)}`} className="font-mono text-saffron hover:underline">
        {r.samagri_orders.order_code}
      </Link>
    );
  }
  if (r.purpose === 'PRIEST_ONBOARDING' && r.customer) {
    return (
      <Link href={`/admin/pandits/${r.customer.id}`} className="text-saffron hover:underline">
        Pandit record
      </Link>
    );
  }
  return <span className="text-muted">—</span>;
}

/** Pending manual-UPI payments (oldest first) with Confirm / Reject, plus recent decisions. */
export function UpiVerifyList({ pending, history }: { pending: UpiRow[]; history: UpiRow[] }) {
  const router = useRouter();
  const [action, setAction] = useState<{ row: UpiRow; approve: boolean } | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function open(row: UpiRow, approve: boolean) {
    setAction({ row, approve });
    setNote('');
    setError(null);
  }

  async function submit() {
    if (!action) return;
    if (!action.approve && note.trim().length < 3) return setError('Say why it was rejected — the customer sees this.');
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('admin_verify_upi_payment', { p_payment_id: action.row.id, p_approve: action.approve, p_note: note.trim() || null });
    setBusy(false);
    if (err?.message?.includes('ALREADY_PAID')) {
      return setError(
        'This booking / order is already paid or cancelled, so this money is extra and cannot be counted. Reject it (for example "Already paid — refunding to you") and send the amount back to the customer by UPI.',
      );
    }
    if (err) return setError(friendlyError(err));
    const amt = formatINR(action.row.amount_paise / 100);
    setNotice(action.approve ? `Confirmed ${amt} (UTR ${action.row.utr}). ${PAYMENT_PURPOSE_LABEL[action.row.purpose]} is now marked paid.` : `Rejected ${amt} (UTR ${action.row.utr}). The customer has been asked to try again.`);
    setAction(null);
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-8">
      {notice && <Alert tone="success">{notice}</Alert>}
      <section aria-labelledby="upi-pending-h">
        <h2 id="upi-pending-h" className="text-lg font-bold">
          Waiting for verification ({pending.length})
        </h2>
        {pending.length === 0 ? (
          <div className="mt-3">
            <EmptyState title="Nothing to verify">New UPI payments appear here as soon as a customer submits the UTR.</EmptyState>
          </div>
        ) : (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm" data-testid="upi-pending">
              <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
                <tr>
                  <th className="px-4 py-3">Submitted</th>
                  <th className="px-4 py-3">UTR</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">For</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pending.map((r) => (
                  <tr key={r.id} className="hover:bg-sand/30">
                    <td className="px-4 py-3 text-xs whitespace-nowrap">{r.submitted_at ? formatDateTimeIST(r.submitted_at) : formatDateTimeIST(r.created_at)}</td>
                    <td className="px-4 py-3">{r.utr ? <CopyUtr utr={r.utr} /> : '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(r.amount_paise / 100)}</td>
                    <td className="px-4 py-3">
                      {PAYMENT_PURPOSE_LABEL[r.purpose]}
                      <span className="block text-xs">
                        <Ref r={r} />
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {r.customer?.full_name ?? r.customer?.email ?? '—'}
                      <span className="block text-xs text-muted">
                        {r.customer?.email ?? ''}
                        {r.customer?.phone ? ` · +91 ${formatPhone(r.customer.phone)}` : ''}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <button type="button" className="btn-primary btn-sm" onClick={() => open(r, true)}>
                          <CheckCircle2 className="h-4 w-4" aria-hidden /> Confirm
                        </button>
                        <button type="button" className="btn-outline btn-sm text-danger" onClick={() => open(r, false)}>
                          <XCircle className="h-4 w-4" aria-hidden /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section aria-labelledby="upi-done-h">
        <h2 id="upi-done-h" className="text-lg font-bold">
          Recently verified
        </h2>
        {history.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No decisions yet.</p>
        ) : (
          <div className="card mt-3 overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm" data-testid="upi-history">
              <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
                <tr>
                  <th className="px-4 py-3">Decision</th>
                  <th className="px-4 py-3">UTR</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">For</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">By / when</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-3">
                      <StatusBadge tone={r.status === 'CAPTURED' ? 'done' : r.status === 'REFUNDED' ? 'neutral' : 'cancelled'}>
                        {r.status === 'CAPTURED' ? 'Confirmed' : r.status === 'REFUNDED' ? 'Refunded' : 'Rejected'}
                      </StatusBadge>
                      {r.review_note && <span className="mt-0.5 block max-w-56 text-xs text-muted">{r.review_note}</span>}
                    </td>
                    <td className="px-4 py-3">{r.utr ? <CopyUtr utr={r.utr} /> : '—'}</td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(r.amount_paise / 100)}</td>
                    <td className="px-4 py-3">
                      {PAYMENT_PURPOSE_LABEL[r.purpose]}
                      <span className="block text-xs">
                        <Ref r={r} />
                      </span>
                    </td>
                    <td className="px-4 py-3">{r.customer?.full_name ?? r.customer?.email ?? '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {r.verifier?.full_name ?? r.verifier?.email ?? '—'}
                      <span className="block text-muted">{r.verified_at ? formatDateTimeIST(r.verified_at) : ''}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={!!action}
        onClose={() => setAction(null)}
        title={action ? `${action.approve ? 'Confirm' : 'Reject'} ${formatINR(action.row.amount_paise / 100)} · UTR ${action.row.utr}` : ''}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setAction(null)}>
              Cancel
            </button>
            <button type="button" className={action?.approve ? 'btn-primary' : 'btn-secondary'} onClick={submit} disabled={busy}>
              {busy && <Spinner />} {action?.approve ? 'Confirm payment' : 'Reject payment'}
            </button>
          </>
        }
      >
        {action && (
          <div className="space-y-3 text-sm text-sandalwood-soft">
            {action.approve ? (
              <p>
                Only confirm after you see <strong>{formatINR(action.row.amount_paise / 100)}</strong> with UTR <strong className="font-mono">{action.row.utr}</strong> received in the UPI / bank
                account. This marks the {PAYMENT_PURPOSE_LABEL[action.row.purpose].toLowerCase()} as paid, exactly like a Razorpay payment.
              </p>
            ) : (
              <p>The customer sees the reason and can pay again (by UPI or online).</p>
            )}
            <div>
              <label htmlFor="upi-note" className="label">
                {action.approve ? (
                  <>
                    Note <span className="font-normal text-muted">(optional)</span>
                  </>
                ) : (
                  'Reason (the customer sees this)'
                )}
              </label>
              <input
                id="upi-note"
                className="input"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={action.approve ? 'e.g. Seen in PhonePe business' : 'e.g. No payment with this UTR received'}
              />
            </div>
            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}
      </Modal>
    </div>
  );
}
