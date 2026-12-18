'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { formatDateTimeIST, friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

export type StrikeRow = {
  id: string;
  kind: 'NO_SHOW' | 'DROP_OUT' | 'LATE_DROP_OUT';
  note: string | null;
  created_at: string;
  created_by: string | null;
  bookings: { id: string; booking_code: string; scheduled_start: string; poojas: { name: string } | null } | null;
};

export const STRIKE_LABEL: Record<StrikeRow['kind'], string> = {
  NO_SHOW: 'No-show',
  LATE_DROP_OUT: 'Late drop-out (under 24 h)',
  DROP_OUT: 'Drop-out',
};

/** No-shows and drop-outs on a Pandit's record, with counts for the last 90 days. */
export function StrikeRecord({ strikes, since }: { strikes: StrikeRow[]; since: string }) {
  const router = useRouter();
  const supabase = createClient();
  const [removing, setRemoving] = useState<StrikeRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const recent = strikes.filter((s) => s.created_at >= since);
  const count = (k: StrikeRow['kind']) => recent.filter((s) => s.kind === k).length;

  async function remove() {
    if (!removing) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.rpc('admin_remove_strike', { p_strike_id: removing.id });
    setBusy(false);
    if (err) return setError(friendlyError(err));
    setRemoving(null);
    router.refresh();
  }

  return (
    <section aria-labelledby="pd-strikes" className="mt-10">
      <h2 id="pd-strikes" className="text-xl font-bold">
        Reliability
      </h2>
      <p className="text-sm text-muted">Last 90 days. Releasing a job in the app counts as a drop-out; inside 24 hours Pandits must contact support.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {(['NO_SHOW', 'LATE_DROP_OUT', 'DROP_OUT'] as const).map((k) => (
          <div key={k} className="card px-4 py-3">
            <p className="text-xs font-semibold tracking-wider text-gold-deep uppercase">{STRIKE_LABEL[k]}</p>
            <p className={`mt-1 text-2xl font-bold ${count(k) > 0 && k !== 'DROP_OUT' ? 'text-danger' : 'text-sandalwood'}`}>{count(k)}</p>
          </div>
        ))}
      </div>
      {strikes.length > 0 && (
        <div className="card mt-3 max-h-80 overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-sand text-xs tracking-wider text-gold-deep uppercase">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">What</th>
                <th className="px-4 py-3">Booking</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {strikes.map((s) => (
                <tr key={s.id}>
                  <td className="px-4 py-2 text-xs whitespace-nowrap">{formatDateTimeIST(s.created_at)}</td>
                  <td className="px-4 py-2">
                    <span className="font-semibold">{STRIKE_LABEL[s.kind]}</span>
                    {s.note && <span className="block text-xs text-muted">{s.note}</span>}
                    <span className="block text-xs text-muted">{s.created_by ? 'Recorded by an admin' : 'Recorded automatically'}</span>
                  </td>
                  <td className="px-4 py-2">
                    {s.bookings ? (
                      <Link href={`/admin/bookings/${s.bookings.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                        {s.bookings.poojas?.name ?? 'Pooja'}
                        <span className="block text-xs font-normal text-muted">
                          {s.bookings.booking_code} · {formatDateTimeIST(s.bookings.scheduled_start)}
                        </span>
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setRemoving(s)} aria-label={`Remove ${STRIKE_LABEL[s.kind]}`}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove this from the record?"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setRemoving(null)} disabled={busy}>
              Keep it
            </button>
            <button type="button" className="btn-danger" onClick={remove} disabled={busy}>
              {busy ? <Spinner /> : 'Remove'}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">Only remove it if it was recorded by mistake. The removal is kept in the activity log.</p>
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </section>
  );
}
