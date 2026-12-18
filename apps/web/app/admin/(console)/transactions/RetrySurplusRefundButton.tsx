'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ADMIN_LOGIN } from '@/lib/roles';
import { formatINR } from '@yagnika/shared';
import { functionErrorMessage } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';

type Result = { ok: boolean; refunds: { status: string; error?: string }[] };

/** Admin approves the refund of a payment that was not counted (paid twice / after cancelling). */
export function RetrySurplusRefundButton({ paymentId, amount }: { paymentId: string; amount: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function retry() {
    if (!window.confirm(`Refund ${formatINR(amount)} to the devotee through Razorpay?`)) return;
    setBusy(true);
    setMessage(null);
    const { data, error } = await createClient().functions.invoke('admin-refund', { body: { kind: 'SURPLUS', id: paymentId } });
    setBusy(false);
    let result = data as Result | null;
    if (error) {
      const ctx = (error as { context?: Response }).context;
      if (ctx && typeof ctx.clone === 'function') {
        const body = (await ctx.clone().json().catch(() => null)) as (Result & { error?: string }) | null;
        if (ctx.status === 403 && body?.error === 'MFA_REQUIRED') {
          router.push(`${ADMIN_LOGIN}?next=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          return;
        }
        if (ctx.status === 502 && body?.refunds) result = body;
      }
      if (!result) {
        setMessage({ ok: false, text: await functionErrorMessage(error, 'en') });
        return;
      }
    }
    const failed = (result?.refunds ?? [{ status: 'FAILED' }]).find((r) => r.status === 'FAILED');
    setMessage(failed ? { ok: false, text: failed.error ?? 'Razorpay refused the refund.' } : { ok: true, text: 'Refund sent to Razorpay.' });
    router.refresh();
  }

  return (
    <span className="mt-1 block">
      <button type="button" onClick={retry} disabled={busy} className="inline-flex items-center gap-1 text-[11px] font-semibold text-saffron hover:underline disabled:opacity-60">
        {busy ? <Spinner className="h-3 w-3" /> : <RotateCcw className="h-3 w-3" aria-hidden />}
        Approve refund
      </button>
      {message && <span className={`block max-w-56 text-[11px] ${message.ok ? 'text-success' : 'text-danger'}`}>{message.text}</span>}
    </span>
  );
}
