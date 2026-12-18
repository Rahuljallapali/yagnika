'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CheckCircle2, UserX } from 'lucide-react';
import { formatDateTimeIST, friendlyError } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

export type NoShowIssue = {
  id: string;
  status: 'OPEN' | 'CONFIRMED' | 'DISMISSED';
  note: string | null;
  arrived: boolean;
  resolution: string | null;
  created_at: string;
  resolved_at: string | null;
};

/** A devotee's "the Pandit didn't come" report: the admin confirms it (booking cancelled, no-show recorded) or dismisses it. */
export function NoShowPanel({ issue }: { issue: NoShowIssue }) {
  const router = useRouter();
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function resolve(confirm: boolean) {
    const q = confirm
      ? 'Confirm the Pandit did not come? The booking is cancelled with no fee and a no-show is recorded on the Pandit. You then approve the refund below.'
      : 'Dismiss the report? The devotee is told the Pandit’s visit was confirmed.';
    if (!window.confirm(q)) return;
    setBusy(confirm ? 'yes' : 'no');
    setError(null);
    const { error: e } = await createClient().rpc('admin_resolve_no_show', { p_issue_id: issue.id, p_confirm: confirm, p_note: note.trim() || null });
    setBusy(null);
    if (e) return setError(friendlyError(e));
    router.refresh();
  }

  const tone = issue.status === 'OPEN' ? 'border-danger/50 bg-red-50/70' : 'border-line bg-sand/40';
  return (
    <section className={`card mt-4 px-5 py-4 ${tone}`} aria-labelledby="ns-h">
      <h2 id="ns-h" className="flex items-center gap-2 text-base font-bold">
        <UserX className="h-5 w-5 text-danger" aria-hidden /> Devotee reports the Pandit did not come
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">
        Reported {formatDateTimeIST(issue.created_at)}.{' '}
        <strong>{issue.arrived ? 'The Pandit HAD entered the arrival code' : 'The arrival code was never entered'}</strong>.
      </p>
      {issue.note && <p className="mt-2 rounded-lg bg-white/70 px-3 py-2 text-sm">“{issue.note}”</p>}
      {issue.status === 'OPEN' ? (
        <>
          <p className="mt-2 text-sm text-muted">Call the devotee and the Pandit (numbers above), then decide.</p>
          <label htmlFor="ns-res" className="label mt-3">
            Note (optional, kept in the history)
          </label>
          <input id="ns-res" className="input" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          {error && (
            <Alert tone="error" className="mt-3">
              {error}
            </Alert>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn-danger btn-sm" onClick={() => resolve(true)} disabled={!!busy}>
              {busy === 'yes' ? <Spinner className="h-4 w-4" /> : <UserX className="h-4 w-4" aria-hidden />} Confirm no-show
            </button>
            <button type="button" className="btn-outline btn-sm" onClick={() => resolve(false)} disabled={!!busy}>
              {busy === 'no' ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} The Pandit did come
            </button>
          </div>
        </>
      ) : (
        <p className="mt-2 text-sm font-semibold text-sandalwood">
          {issue.status === 'CONFIRMED' ? 'Confirmed: the Pandit did not come.' : 'Dismissed: the Pandit’s visit was confirmed.'}
          {issue.resolved_at && <span className="font-normal text-muted"> {formatDateTimeIST(issue.resolved_at)}</span>}
          {issue.resolution && <span className="block font-normal text-muted">{issue.resolution}</span>}
        </p>
      )}
    </section>
  );
}
