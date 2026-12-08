'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { FileText, RotateCcw, ShieldAlert, Wallet } from 'lucide-react';
import { friendlyError, type VerificationStatus } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Chart } from '../../_ui/Chart';
import { DocumentViewer } from '../../priests/PriestQueue';

/** Suspend / reinstate, record a payout, view the ID proof. */
export function PanditActions({
  priestId,
  name,
  status,
  blocked,
  idProofPath,
}: {
  priestId: string;
  name: string;
  status: VerificationStatus;
  blocked: boolean;
  idProofPath: string | null;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<'suspend' | 'doc' | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function setSuspended(suspend: boolean) {
    if (suspend && reason.trim().length < 5) return setError('Please give a reason (the Pandit sees it).');
    setBusy(true);
    setError(null);
    const { error: err } = await createClient().rpc('admin_set_priest_suspended', { p_priest_id: priestId, p_suspended: suspend, p_reason: suspend ? reason.trim() : null });
    setBusy(false);
    if (err) return suspend ? setError(friendlyError(err)) : setNotice(friendlyError(err));
    setDialog(null);
    setNotice(suspend ? `${name} is suspended; upcoming bookings were handed to auto-match.` : `${name} is reinstated.`);
    router.refresh();
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/admin/payouts?priest=${priestId}`} className="btn-outline btn-sm">
          <Wallet className="h-4 w-4" aria-hidden /> Record payout
        </Link>
        {idProofPath && (
          <button type="button" className="btn-outline btn-sm" onClick={() => setDialog('doc')}>
            <FileText className="h-4 w-4" aria-hidden /> ID proof
          </button>
        )}
        {status === 'APPROVED' && (
          <button
            type="button"
            className="btn-danger btn-sm"
            onClick={() => {
              setReason('');
              setError(null);
              setDialog('suspend');
            }}
          >
            <ShieldAlert className="h-4 w-4" aria-hidden /> Suspend
          </button>
        )}
        {status === 'SUSPENDED' && (
          <button type="button" className="btn-primary btn-sm" onClick={() => setSuspended(false)} disabled={busy || blocked} title={blocked ? 'Unblock the account in Users first' : undefined}>
            {busy ? <Spinner /> : <RotateCcw className="h-4 w-4" aria-hidden />} Reinstate
          </button>
        )}
      </div>
      {notice && (
        <Alert tone="info" className="mt-3">
          {notice}
        </Alert>
      )}
      <Modal
        open={dialog === 'suspend'}
        onClose={() => setDialog(null)}
        title={`Suspend ${name}?`}
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setDialog(null)}>
              Cancel
            </button>
            <button type="button" className="btn-secondary" onClick={() => setSuspended(true)} disabled={busy}>
              {busy ? <Spinner /> : <ShieldAlert className="h-4 w-4" aria-hidden />} Suspend
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">They get no leads and can’t take bookings. Their accepted / on-the-way bookings and unanswered direct requests go back to auto-match.</p>
        <label htmlFor="pd-reason" className="label mt-3">
          Reason (shown to the Pandit)
        </label>
        <textarea id="pd-reason" rows={3} maxLength={500} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
      <Modal open={dialog === 'doc'} onClose={() => setDialog(null)} title={`ID proof · ${name}`} size="lg">
        {idProofPath && <DocumentViewer key={idProofPath} path={idProofPath} />}
      </Modal>
    </div>
  );
}

/** Monthly Dakshina + tips for completed poojas. */
export function PanditEarningsChart({ labels, dakshina, tips }: { labels: string[]; dakshina: number[]; tips: number[] }) {
  return (
    <Chart
      title="Earnings by month (completed poojas)"
      labels={labels}
      format={(n) => (n >= 1000 ? `₹${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : `₹${Math.round(n)}`)}
      series={[
        { key: 'dakshina', label: 'Dakshina', color: '#EA580C', kind: 'bar', values: dakshina },
        { key: 'tips', label: 'Tips', color: '#F59E0B', kind: 'bar', values: tips },
      ]}
    />
  );
}
