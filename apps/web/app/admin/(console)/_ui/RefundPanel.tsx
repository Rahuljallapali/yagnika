'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, PackageX, RotateCcw } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, type AdminRefundRequest, type AdminRefundStatus, type Refund, type RefundKind } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { ADMIN_LOGIN } from '@/lib/roles';
import { functionErrorMessage, cn } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, StatusBadge } from '@/components/ui/Feedback';

const STATUS_TONE: Record<Refund['status'], 'done' | 'waiting' | 'cancelled' | 'neutral'> = { PROCESSED: 'done', PENDING: 'waiting', FAILED: 'cancelled', MANUAL: 'neutral' };

type RefundRow = Refund & { creator: { full_name: string | null } | null };
type RefundData = { status: AdminRefundStatus; rows: RefundRow[] } | { error: string };

async function fetchRefundData(kind: RefundKind, id: string): Promise<RefundData> {
  const supabase = createClient();
  const q = supabase.from('refunds').select('*, creator:profiles!refunds_created_by_fkey(full_name)').order('created_at', { ascending: false });
  const filtered = kind === 'BOOKING' ? q.eq('booking_id', id) : kind === 'ORDER' ? q.eq('samagri_order_id', id) : q.eq('kind', 'ONBOARDING').eq('user_id', id);
  const [{ data: st, error: e1 }, { data: list }] = await Promise.all([supabase.rpc('admin_refund_status', { p_kind: kind, p_id: id }), filtered]);
  if (e1) return { error: friendlyError(e1) };
  return { status: st as AdminRefundStatus, rows: (list ?? []) as RefundRow[] };
}

type RefundResult ={ ok: boolean; amount: number; refunds: { refund_id: string; amount: number; status: string; error?: string }[] };

/**
 * Refunds for a booking, a Samagri order or a Pandit's joining fee: what's due under the policy,
 * a Razorpay refund (admin-refund Edge Function), a manual "already refunded" record, and the history.
 */
export function RefundPanel({
  kind,
  id,
  label,
  manualRpc,
  allowItemRefund = false,
  editableAmount = false,
  className,
}: {
  kind: RefundKind;
  id: string;
  label: string;
  /** RPC that records a manual refund of the full amount due (bookings / orders) */
  manualRpc?: 'admin_mark_refunded' | 'admin_mark_samagri_refunded';
  /** Delivered / paid order: refund any amount for damaged, wrong or missing items */
  allowItemRefund?: boolean;
  /** Let the admin refund less than the amount due */
  editableAmount?: boolean;
  className?: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<AdminRefundStatus | null>(null);
  const [rows, setRows] = useState<RefundRow[]>([]);
  const [dialog, setDialog] = useState<'razorpay' | 'manual' | 'items' | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: 'success' | 'warning' | 'error'; text: string } | null>(null);

  const apply = useCallback((r: RefundData) => {
    if ('error' in r) return setNotice({ tone: 'error', text: r.error });
    setStatus(r.status);
    setRows(r.rows);
  }, []);
  const load = useCallback(() => fetchRefundData(kind, id).then(apply), [kind, id, apply]);

  useEffect(() => {
    let live = true;
    fetchRefundData(kind, id).then((r) => {
      if (live) apply(r);
    });
    return () => {
      live = false;
    };
  }, [kind, id, apply]);

  const due = status?.due ?? 0;
  const online = status?.online ?? 0;
  const viaRazorpay = Math.min(due, online);

  function open(d: 'razorpay' | 'manual' | 'items') {
    setError(null);
    setReason('');
    setAmount(d === 'razorpay' ? String(viaRazorpay) : '');
    setDialog(d);
  }

  async function refundOnline(itemRefund: boolean) {
    const n = Number(amount);
    if (itemRefund || editableAmount) {
      if (!Number.isInteger(n) || n <= 0) return setError('Enter the amount in whole rupees.');
      if (!itemRefund && n > viaRazorpay) return setError(`At most ${formatINR(viaRazorpay)} can be refunded online.`);
    }
    if (itemRefund && reason.trim().length < 5) return setError('Describe what was damaged, wrong or missing.');
    setBusy(true);
    setError(null);
    const body: AdminRefundRequest = { kind, id, ...(itemRefund || (editableAmount && n !== viaRazorpay) ? { amount: n } : {}), ...(reason.trim() ? { reason: reason.trim() } : {}) };
    const { data, error: err } = await createClient().functions.invoke('admin-refund', { body });
    setBusy(false);
    let result = data as RefundResult | null;
    if (err) {
      // 502 = some parts failed; the body still lists each refund
      const ctx = (err as { context?: Response }).context;
      if (ctx && typeof ctx.clone === 'function' && ctx.status === 403) {
        // The session hasn't done the authenticator step (aal1) — finish it, then come back here.
        const body = (await ctx.clone().json().catch(() => null)) as { error?: string } | null;
        if (body?.error === 'MFA_REQUIRED') {
          router.push(`${ADMIN_LOGIN}?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
      }
      if (ctx && typeof ctx.clone === 'function' && ctx.status === 502) {
        try {
          result = (await ctx.clone().json()) as RefundResult;
        } catch {
          result = null;
        }
      }
      if (!result) {
        setError(await functionErrorMessage(err, 'en'));
        return;
      }
    }
    setDialog(null);
    const failed = result!.refunds.filter((r) => r.status === 'FAILED');
    setNotice(
      failed.length
        ? { tone: 'warning', text: `Razorpay refused ${failed.length} part${failed.length === 1 ? '' : 's'}${failed[0].error ? ` (${failed[0].error})` : ''}. The amount was released — try again, or refund by bank transfer and mark it refunded manually.` }
        : { tone: 'success', text: `${formatINR(result!.amount)} refund sent to Razorpay for ${label}. It reaches the devotee in 5–7 working days.` },
    );
    await load();
    router.refresh();
  }

  async function markManual() {
    if (!manualRpc) return;
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc(manualRpc, manualRpc === 'admin_mark_refunded' ? { p_booking_id: id } : { p_order_id: id });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setDialog(null);
    setNotice({ tone: 'success', text: `Recorded a manual refund of ${formatINR(due)} for ${label}.` });
    await load();
    router.refresh();
  }

  if (!status) return null;
  const nothing = due <= 0 && rows.length === 0 && !allowItemRefund;
  if (nothing) return null;

  return (
    <section className={cn('rounded-xl border border-line bg-white/70 p-3 text-sm', className)} aria-label={`Refunds for ${label}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 font-bold text-sandalwood">
          <RotateCcw className="h-4 w-4 text-saffron" aria-hidden /> Refunds
        </p>
        <p className="text-xs text-muted">
          Due {formatINR(due)} · online {formatINR(online)} · refunded {formatINR(status.refunded)}
          {status.pending > 0 ? ` · pending ${formatINR(status.pending)}` : ''}
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {viaRazorpay > 0 && (
          <button type="button" className="btn-primary btn-sm" onClick={() => open('razorpay')}>
            <RotateCcw className="h-4 w-4" aria-hidden /> Refund {formatINR(viaRazorpay)} via Razorpay
          </button>
        )}
        {due > 0 && manualRpc && (
          <button type="button" className="btn-outline btn-sm" onClick={() => open('manual')}>
            <CheckCircle2 className="h-4 w-4" aria-hidden /> Mark refunded manually
          </button>
        )}
        {allowItemRefund && online > 0 && (
          <button type="button" className="btn-outline btn-sm" onClick={() => open('items')}>
            <PackageX className="h-4 w-4" aria-hidden /> Refund for damaged / missing items
          </button>
        )}
      </div>
      {due > 0 && online === 0 && <p className="mt-2 text-xs text-muted">Nothing to refund through Razorpay (paid in cash, by UPI, or already refunded). For UPI payments, send the refund by UPI to the customer (the UPI ID / UTR are on the payment); otherwise by bank transfer or cash — then mark it refunded manually.</p>}
      {notice && (
        <Alert tone={notice.tone} className="mt-2">
          {notice.text}
        </Alert>
      )}
      {rows.length > 0 && (
        <ul className="mt-2 divide-y divide-dashed divide-line text-xs">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
              <span>
                <StatusBadge tone={STATUS_TONE[r.status]}>{r.status}</StatusBadge> <span className="font-semibold">{formatINR(r.amount)}</span>
                {r.razorpay_refund_id && <span className="ml-1 font-mono text-muted">{r.razorpay_refund_id}</span>}
                {r.reason && <span className="block text-muted">{r.reason}</span>}
                {r.error && <span className="block text-danger">{r.error}</span>}
              </span>
              <span className="text-muted">
                {formatDateTimeIST(r.created_at)}
                {r.creator?.full_name ? ` · ${r.creator.full_name}` : ''}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Modal
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={dialog === 'manual' ? `Mark ${label} refunded?` : dialog === 'items' ? `Item refund · ${label}` : `Refund ${label} via Razorpay?`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn-primary" disabled={busy} onClick={() => (dialog === 'manual' ? markManual() : refundOnline(dialog === 'items'))}>
              {busy && <Spinner />} {dialog === 'manual' ? 'Mark refunded' : 'Send refund'}
            </button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-sandalwood-soft">
          {dialog === 'manual' && <p>Use this when the money was refunded outside Razorpay (cash, bank transfer). It records a manual refund of {formatINR(due)}.</p>}
          {dialog === 'razorpay' && <p>Razorpay sends the money back to the original payment method (usually 5–7 working days). Yagnika absorbs the gateway charges.</p>}
          {dialog === 'items' && <p>For damaged, wrong or missing items reported within the policy window. Refunds the amount below to the devotee’s original payment method.</p>}
          {(dialog === 'items' || (dialog === 'razorpay' && editableAmount)) && (
            <div>
              <label htmlFor={`rf-amt-${id}`} className="label">
                Amount (₹)
              </label>
              <input id={`rf-amt-${id}`} inputMode="numeric" className="input" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 7))} />
            </div>
          )}
          {dialog !== 'manual' && (
            <div>
              <label htmlFor={`rf-why-${id}`} className="label">
                Reason {dialog === 'razorpay' && <span className="font-normal text-muted">(optional)</span>}
              </label>
              <input id={`rf-why-${id}`} className="input" maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder={dialog === 'items' ? 'e.g. Flowers arrived wilted (photo via WhatsApp)' : ''} />
            </div>
          )}
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      </Modal>
    </section>
  );
}
