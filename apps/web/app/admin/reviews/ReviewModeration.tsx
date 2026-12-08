'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { formatDateTimeIST, friendlyError, type Review } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, Stars, StatusBadge } from '@/components/ui/Feedback';

export type AdminReviewRow = { priests: { id: string; full_name: string } | null; bookings: { id: string; booking_code: string } | null };

const REASONS = ['Abusive or offensive language', 'Shares contact details', 'Not about this pooja', 'Spam'];

export function ReviewModeration({ reviews }: { reviews: (Review & AdminReviewRow)[] }) {
  const router = useRouter();
  const [hiding, setHiding] = useState<(Review & AdminReviewRow) | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function setHidden(r: Review, hidden: boolean, why: string | null) {
    if (hidden && (!why || why.trim().length < 3)) return setError('Please give a reason for hiding it.');
    setBusy(r.id);
    setError(null);
    const { error: err } = await createClient().rpc('admin_set_review_hidden', { p_review_id: r.id, p_hidden: hidden, p_reason: hidden ? why!.trim() : null });
    setBusy(null);
    if (err) {
      if (hidden) return setError(friendlyError(err));
      return setNotice(friendlyError(err));
    }
    setHiding(null);
    setNotice(hidden ? `Review by ${r.reviewer_name} is hidden; the Pandit’s rating was recalculated.` : `Review by ${r.reviewer_name} is visible again.`);
    router.refresh();
  }

  if (reviews.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title="No reviews match these filters" />
      </div>
    );
  }

  return (
    <>
      {notice && (
        <Alert tone="success" className="mt-4">
          {notice}
        </Alert>
      )}
      <ul className="mt-4 space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className={r.is_hidden ? 'card border-dashed bg-stone-50/80 px-5 py-4' : 'card px-5 py-4'}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Stars value={r.rating} />
                  <span className="font-semibold text-sandalwood">{r.reviewer_name}</span>
                  <span className="text-xs text-muted">for</span>
                  {r.priests ? (
                    <Link href={`/admin/priests?id=${r.priests.id}`} className="text-sm font-semibold text-saffron hover:underline">
                      {r.priests.full_name}
                    </Link>
                  ) : (
                    '—'
                  )}
                  {r.is_hidden ? <StatusBadge tone="cancelled">Hidden</StatusBadge> : <StatusBadge tone="done">Visible</StatusBadge>}
                </div>
                {r.comment ? <p className="mt-1.5 text-sm whitespace-pre-line text-ink">{r.comment}</p> : <p className="mt-1.5 text-sm text-muted italic">No comment</p>}
                <p className="mt-1.5 text-xs text-muted">
                  {formatDateTimeIST(r.created_at)}
                  {r.bookings && (
                    <>
                      {' · '}
                      <Link href={`/admin/bookings/${r.bookings.id}`} className="font-mono text-saffron hover:underline">
                        {r.bookings.booking_code}
                      </Link>
                    </>
                  )}
                </p>
                {r.is_hidden && r.hidden_reason && <p className="mt-1 text-xs text-danger">Hidden: {r.hidden_reason}</p>}
              </div>
              {r.is_hidden ? (
                <button type="button" className="btn-outline btn-sm" onClick={() => setHidden(r, false, null)} disabled={busy !== null}>
                  {busy === r.id ? <Spinner /> : <Eye className="h-4 w-4" aria-hidden />} Unhide
                </button>
              ) : (
                <button
                  type="button"
                  className="btn-ghost btn-sm text-danger"
                  onClick={() => {
                    setHiding(r);
                    setReason('');
                    setError(null);
                  }}
                >
                  <EyeOff className="h-4 w-4" aria-hidden /> Hide
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>

      <Modal
        open={!!hiding}
        onClose={() => setHiding(null)}
        title="Hide this review?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setHiding(null)}>
              Cancel
            </button>
            <button type="button" className="btn-secondary" onClick={() => hiding && setHidden(hiding, true, reason)} disabled={busy !== null}>
              {busy ? <Spinner /> : <EyeOff className="h-4 w-4" aria-hidden />} Hide review
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">The devotee who wrote it still sees it; everyone else doesn’t, and it no longer counts towards the Pandit’s rating.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {REASONS.map((x) => (
            <button key={x} type="button" className="chip text-xs" aria-pressed={reason === x} onClick={() => setReason(x)}>
              {x}
            </button>
          ))}
        </div>
        <label htmlFor="hide-reason" className="label mt-3">
          Reason
        </label>
        <textarea id="hide-reason" rows={2} maxLength={300} className="input" value={reason} onChange={(e) => setReason(e.target.value)} />
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </Modal>
    </>
  );
}
