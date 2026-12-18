'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, UserX } from 'lucide-react';
import type { Booking } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { Modal } from '@/components/ui/Modal';

type Issue = { id: string; status: 'OPEN' | 'CONFIRMED' | 'DISMISSED' };
const OPEN_STATUSES = ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'];

/**
 * From 30 minutes after the start, while the Pandit has not marked the pooja complete: the devotee
 * says it is done (completes the booking) or that the Pandit did not come (a report the team
 * reviews). Also shows the state of an earlier report.
 */
export function PoojaDoneCheck({ booking, onChange }: { booking: Pick<Booking, 'id' | 'status' | 'priest_id' | 'scheduled_start'>; onChange: () => void }) {
  const supabase = createClient();
  const { t, err } = useI18n();
  const tr = t.tracker;
  const [issue, setIssue] = useState<Issue | null>(null);
  const [due, setDue] = useState(false);
  const [busy, setBusy] = useState<'done' | 'report' | null>(null);
  const [asking, setAsking] = useState(false);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const check = () => setDue(Date.now() >= Date.parse(booking.scheduled_start) + 30 * 60_000);
    check();
    const id = setInterval(check, 60_000);
    return () => clearInterval(id);
  }, [booking.scheduled_start]);

  useEffect(() => {
    supabase
      .from('booking_issues')
      .select('id, status')
      .eq('booking_id', booking.id)
      .maybeSingle()
      .then(({ data }) => setIssue((data as Issue | null) ?? null));
  }, [booking.id, booking.status, supabase]);

  if (issue) {
    const text = issue.status === 'OPEN' ? tr.noShowOpen : issue.status === 'DISMISSED' ? tr.noShowDismissed : tr.noShowConfirmed;
    return (
      <Alert tone={issue.status === 'DISMISSED' ? 'info' : 'warning'} className="mt-4">
        {text}
      </Alert>
    );
  }
  if (!due || !booking.priest_id || !OPEN_STATUSES.includes(booking.status)) return null;

  async function done() {
    setBusy('done');
    setError(null);
    const { error: e } = await supabase.rpc('confirm_pooja_done', { p_booking_id: booking.id });
    setBusy(null);
    if (e) return setError(err(e));
    onChange();
  }

  async function report() {
    setBusy('report');
    setError(null);
    const { data, error: e } = await supabase.rpc('report_no_show', { p_booking_id: booking.id, p_note: note.trim() || null });
    setBusy(null);
    if (e) return setError(err(e));
    setAsking(false);
    setIssue(data as Issue);
    onChange();
  }

  return (
    <section className="card mt-4 border-marigold/50 bg-amber-50/60 px-5 py-4" aria-labelledby="done-h">
      <h2 id="done-h" className="text-base font-bold">
        {tr.doneTitle}
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">{tr.doneText}</p>
      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn-primary btn-sm" onClick={done} disabled={!!busy}>
          {busy === 'done' ? <Spinner className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} {tr.doneYes}
        </button>
        <button type="button" className="btn-outline btn-sm" onClick={() => setAsking(true)} disabled={!!busy}>
          <UserX className="h-4 w-4" aria-hidden /> {tr.noShowBtn}
        </button>
      </div>
      <Modal
        open={asking}
        onClose={() => setAsking(false)}
        title={tr.noShowBtn}
        footer={
          <button type="button" className="btn-primary" onClick={report} disabled={busy === 'report'}>
            {busy === 'report' && <Spinner className="h-4 w-4" />} {tr.noShowSend}
          </button>
        }
      >
        <p className="text-sm text-sandalwood-soft">{tr.noShowConfirm}</p>
        <label htmlFor="ns-note" className="label mt-3">
          {tr.noShowNote}
        </label>
        <textarea id="ns-note" className="input min-h-20" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
      </Modal>
    </section>
  );
}
