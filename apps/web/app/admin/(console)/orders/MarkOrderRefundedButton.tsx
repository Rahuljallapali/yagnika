'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatINR, friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Spinner } from '@/components/ui/Feedback';

/** Records that the refund for a cancelled, paid Samagri order was issued. */
export function MarkOrderRefundedButton({ orderId, orderCode, amount }: { orderId: string; orderCode: string; amount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markRefunded() {
    if (!window.confirm(`Confirm that ${formatINR(amount)} for ${orderCode} has been refunded to the devotee?`)) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await createClient().rpc('admin_mark_samagri_refunded', { p_order_id: orderId });
    setBusy(false);
    if (rpcError) return setError(friendlyError(rpcError));
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" onClick={markRefunded} disabled={busy} className="btn-ghost btn-sm whitespace-nowrap">
        {busy && <Spinner />}
        Mark refunded
      </button>
      {error && (
        <span role="alert" className="text-[11px] text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
