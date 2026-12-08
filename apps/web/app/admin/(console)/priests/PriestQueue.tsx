'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BadgeCheck, CheckCircle2, ExternalLink, FileText, RotateCcw, ShieldAlert, XCircle } from 'lucide-react';
import { formatDateTimeIST, friendlyError, VERIFICATION_LABEL, type Priest } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { formatPhone } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';
import { RefundPanel } from '../_ui/RefundPanel';

export interface AdminPriest {
  profiles: { email: string | null; avatar_url: string | null; is_blocked: boolean } | null;
}

const statusTone = (s: Priest['verification_status']) => (s === 'APPROVED' ? 'done' : s === 'REJECTED' || s === 'SUSPENDED' ? 'cancelled' : 'waiting');

/** Mounted with `key={path}`, so each document starts from a clean loading state. */
export function DocumentViewer({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isPdf = path.toLowerCase().endsWith('.pdf');

  useEffect(() => {
    let cancelled = false;
    createClient()
      .storage.from('priest-documents')
      .createSignedUrl(path, 600)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        if (err || !data) setError(err?.message ?? 'Could not open the document.');
        else setUrl(data.signedUrl);
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!url)
    return (
      <p className="py-8 text-center text-sm text-muted">
        <Spinner label="Opening document…" />
      </p>
    );
  return (
    <div>
      {isPdf ? (
        <iframe src={url} title="ID proof (PDF)" className="h-[60vh] w-full rounded-xl border border-line bg-white" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="ID proof" className="max-h-[60vh] w-full rounded-xl border border-line bg-white object-contain" />
      )}
      <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
        <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Open in new tab (link valid 10 minutes)
      </a>
    </div>
  );
}

export function PriestQueue({ priests }: { priests: (Priest & AdminPriest)[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState<(Priest & AdminPriest) | null>(null);
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState<'APPROVED' | 'REJECTED' | 'SUSPEND' | 'REINSTATE' | 'WAIVE' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function open(p: Priest & AdminPriest) {
    setSelected(p);
    setNotes(p.verification_status === 'APPROVED' ? '' : (p.verification_notes ?? ''));
    setError(null);
  }

  async function setSuspended(suspend: boolean) {
    if (!selected) return;
    if (suspend && notes.trim().length < 5) return setError('Please add a reason for the suspension (the Pandit sees it).');
    if (suspend && !window.confirm(`Suspend ${selected.full_name}? Their upcoming bookings are handed to other Pandits straight away.`)) return;
    setBusy(suspend ? 'SUSPEND' : 'REINSTATE');
    setError(null);
    const { data, error: err } = await createClient().rpc('admin_set_priest_suspended', { p_priest_id: selected.id, p_suspended: suspend, p_reason: suspend ? notes.trim() : null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    setNotice(suspend ? `${selected.full_name} is suspended. Upcoming bookings were released to auto-match.` : `${selected.full_name} is reinstated and can take bookings again.`);
    setSelected(data ? { ...selected, ...(data as Priest) } : null);
    router.refresh();
  }

  /** Approve and activate without the joining fee (fee waiver). */
  async function activateWaived() {
    if (!selected) return;
    if (
      !window.confirm(
        `Activate ${selected.full_name} without the joining fee?\n\nThis approves the Pandit and waives the fee. It is recorded in the activity log.`,
      )
    )
      return;
    setBusy('WAIVE');
    setError(null);
    const { error: err } = await createClient().rpc('admin_activate_priest', { p_priest_id: selected.id, p_note: notes.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    setNotice(`${selected.full_name} is active (joining fee waived) and can take bookings now.`);
    setSelected(null);
    router.refresh();
  }

  async function review(status: 'APPROVED' | 'REJECTED') {
    if (!selected) return;
    if (status === 'REJECTED' && notes.trim().length < 5) return setError('Please add notes explaining what the Pandit must correct.');
    setBusy(status);
    setError(null);
    const { error: err } = await createClient().rpc('admin_review_priest', { p_priest_id: selected.id, p_status: status, p_notes: notes.trim() || null });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    setSelected(null);
    router.refresh();
  }

  if (priests.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title="No Pandits match these filters">The verification queue is clear.</EmptyState>
      </div>
    );
  }

  return (
    <>
      {notice && (
        <Alert tone="success" className="mt-6">
          {notice}
        </Alert>
      )}
      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Pandit</th>
              <th className="px-4 py-3">Qualification</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Fee</th>
              <th className="px-4 py-3">ID proof</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {priests.map((p) => (
              <tr key={p.id} className="hover:bg-sand/30">
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <PriestAvatar name={p.full_name} url={p.profiles?.avatar_url ?? null} size={40} />
                    <div className="min-w-0">
                      <Link href={`/admin/pandits/${p.id}`} className="font-semibold text-sandalwood hover:text-saffron hover:underline">
                        {p.full_name}
                      </Link>
                      {p.profiles?.is_blocked && <span className="badge ml-1.5 bg-red-50 text-danger ring-1 ring-danger/30">Blocked</span>}
                      <span className="block text-xs text-muted">{p.profiles?.email ?? `+91 ${formatPhone(p.phone)}`}</span>
                    </div>
                  </div>
                </td>
                <td className="max-w-56 px-4 py-3 text-xs">{p.vedic_qualification ?? '—'}</td>
                <td className="px-4 py-3">{p.base_city}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={p.is_verified_paid ? 'done' : 'waiting'}>{p.fee_waived ? 'Waived' : p.is_verified_paid ? 'Paid' : 'Unpaid'}</StatusBadge>
                </td>
                <td className="px-4 py-3">{p.id_proof_path ? <FileText className="h-4 w-4 text-success" aria-label="Uploaded" /> : <span className="text-xs text-danger">Missing</span>}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={statusTone(p.verification_status)}>{VERIFICATION_LABEL[p.verification_status]}</StatusBadge>
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="btn-outline btn-sm" onClick={() => open(p)}>
                    {p.verification_status === 'APPROVED' || p.verification_status === 'SUSPENDED' ? 'Manage' : 'Review'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={selected ? `Review ${selected.full_name}` : 'Review'}
        size="xl"
        footer={
          selected &&
          (selected.verification_status === 'SUSPENDED' ? (
            <button type="button" className="btn-primary" onClick={() => setSuspended(false)} disabled={busy !== null || !!selected.profiles?.is_blocked}>
              {busy === 'REINSTATE' ? <Spinner /> : <RotateCcw className="h-4 w-4" aria-hidden />} Reinstate
            </button>
          ) : selected.verification_status === 'APPROVED' ? (
            <>
              <button type="button" className="btn-danger" onClick={() => setSuspended(true)} disabled={busy !== null}>
                {busy === 'SUSPEND' ? <Spinner /> : <ShieldAlert className="h-4 w-4" aria-hidden />} Suspend
              </button>
              {!selected.is_verified_paid && (
                <button type="button" className="btn-outline" onClick={activateWaived} disabled={busy !== null || !!selected.profiles?.is_blocked}>
                  {busy === 'WAIVE' ? <Spinner /> : <BadgeCheck className="h-4 w-4" aria-hidden />} Activate without payment
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="btn-danger" onClick={() => review('REJECTED')} disabled={busy !== null}>
                {busy === 'REJECTED' ? <Spinner /> : <XCircle className="h-4 w-4" aria-hidden />} Reject
              </button>
              {!selected.is_verified_paid && (
                <button type="button" className="btn-outline" onClick={activateWaived} disabled={busy !== null || !!selected.profiles?.is_blocked}>
                  {busy === 'WAIVE' ? <Spinner /> : <BadgeCheck className="h-4 w-4" aria-hidden />} Activate without payment
                </button>
              )}
              <button type="button" className="btn-primary" onClick={() => review('APPROVED')} disabled={busy !== null}>
                {busy === 'APPROVED' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Approve
              </button>
            </>
          ))
        }
      >
        {selected && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <div className="flex items-center gap-3">
                <PriestAvatar name={selected.full_name} url={selected.profiles?.avatar_url ?? null} size={56} />
                <div>
                  <p className="font-heading text-lg font-bold">{selected.full_name}</p>
                  <p className="text-sm text-muted">
                    +91 {formatPhone(selected.phone)}
                    {selected.profiles?.email ? ` · ${selected.profiles.email}` : ''}
                  </p>
                </div>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
                {(
                  [
                    ['Gotra', selected.gotra],
                    ['Experience', `${selected.years_experience} years`],
                    ['Pathshala', selected.vedic_school],
                    ['Qualification', selected.vedic_qualification],
                    ['Languages', selected.languages.join(', ')],
                    ['Specialisations', selected.specializations.join(', ') || 'All poojas'],
                    ['Base', `${selected.base_city} (${selected.base_lat.toFixed(4)}, ${selected.base_lng.toFixed(4)})`],
                    ['Radius', `${selected.service_radius_km} km`],
                    [
                      'Fee',
                      selected.fee_waived
                        ? `Waived ${selected.fee_waived_at ? formatDateTimeIST(selected.fee_waived_at) : ''}`
                        : selected.is_verified_paid
                          ? `Paid ${selected.paid_at ? formatDateTimeIST(selected.paid_at) : ''}`
                          : 'Not paid',
                    ],
                    ['Status', VERIFICATION_LABEL[selected.verification_status]],
                    ['Registered', formatDateTimeIST(selected.created_at)],
                    ['Updated', formatDateTimeIST(selected.updated_at)],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-sand/50 px-3 py-2">
                    <dt className="text-[11px] font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
                    <dd className="text-sandalwood">{v || '—'}</dd>
                  </div>
                ))}
              </dl>
              {selected.bio && <p className="mt-3 text-sm text-sandalwood-soft italic">“{selected.bio}”</p>}
              {!selected.is_verified_paid && selected.verification_status !== 'SUSPENDED' && (
                <Alert tone="warning" className="mt-4">
                  The joining fee is not paid yet — approval only activates the account once the fee is captured. To activate an invited Pandit without the
                  fee, use <strong>Activate without payment</strong> (recorded in the activity log).
                </Alert>
              )}
              {selected.verification_status === 'APPROVED' && (
                <Alert tone="info" className="mt-4" title="Suspending">
                  A suspended Pandit gets no leads and can’t take bookings. Their accepted / on-the-way bookings and unanswered direct requests are handed straight back to
                  auto-match. Reinstate any time.
                </Alert>
              )}
              {selected.verification_status === 'SUSPENDED' && (
                <Alert tone="warning" className="mt-4" title="Suspended">
                  {selected.verification_notes ?? 'No reason recorded.'}
                  {selected.profiles?.is_blocked && <p className="mt-1">This account is blocked — unblock it in Users to reinstate the Pandit.</p>}
                </Alert>
              )}
              {selected.is_verified_paid && (selected.verification_status === 'PENDING' || selected.verification_status === 'REJECTED') && (
                <RefundPanel kind="ONBOARDING" id={selected.id} label={`${selected.full_name}’s joining fee`} className="mt-4" />
              )}
              <label htmlFor="review-notes" className="label mt-4">
                {selected.verification_status === 'APPROVED' ? (
                  <>
                    Reason <span className="font-normal text-muted">(required to suspend — the Pandit sees it)</span>
                  </>
                ) : selected.verification_status === 'SUSPENDED' ? (
                  'Notes'
                ) : (
                  <>Notes to the Pandit {selected.verification_status !== 'REJECTED' && <span className="font-normal text-muted">(required when rejecting)</span>}</>
                )}
              </label>
              <textarea id="review-notes" rows={3} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              {error && (
                <Alert tone="error" className="mt-3">
                  {error}
                </Alert>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold tracking-widest text-gold-deep uppercase">ID proof</h3>
              {selected.id_proof_path ? <DocumentViewer key={selected.id_proof_path} path={selected.id_proof_path} /> : <Alert tone="warning">No ID proof uploaded yet.</Alert>}
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
