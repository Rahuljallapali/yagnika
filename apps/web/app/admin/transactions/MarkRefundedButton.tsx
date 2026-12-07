'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { formatINR, friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Spinner } from '@/components/ui/Feedback';

/** Records that the refund for a cancelled booking was issued (Razorpay dashboard or cash). */
export function MarkRefundedButton({ bookingId, bookingCode, amount }: { bookingId: string; bookingCode: string; amount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function markRefunded() {
    if (!window.confirm(`Confirm that ${formatINR(amount)} for ${bookingCode} has been refunded to the devotee?`)) return;
    setBusy(true);
    setError(null);
    const { error: rpcError } = await createClient().rpc('admin_mark_refunded', { p_booking_id: bookingId });
    setBusy(false);
    if (rpcError) return setError(friendlyError(rpcError));
    router.refresh();
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button type="button" onClick={markRefunded} disabled={busy} className="btn-ghost whitespace-nowrap text-xs">
        {busy ? <Spinner /> : null}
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
