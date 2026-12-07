'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CheckCircle2, ExternalLink, FileText, XCircle } from 'lucide-react';
import { formatDateTimeIST, friendlyError, VERIFICATION_LABEL, type Priest } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { formatPhone } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner, StatusBadge } from '@/components/ui/Feedback';
import { PriestAvatar } from '@/components/priest/PriestCard';

export interface AdminPriest {
  profiles: { email: string | null } | null;
}

/** Mounted with `key={path}`, so each document starts from a clean loading state. */
function DocumentViewer({ path }: { path: string }) {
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
  const [busy, setBusy] = useState<'APPROVED' | 'REJECTED' | null>(null);
  const [error, setError] = useState<string | null>(null);

  function open(p: Priest & AdminPriest) {
    setSelected(p);
    setNotes(p.verification_notes ?? '');
    setError(null);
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
                  <span className="font-semibold text-sandalwood">{p.full_name}</span>
                  <span className="block text-xs text-muted">{p.profiles?.email ?? `+91 ${formatPhone(p.phone)}`}</span>
                </td>
                <td className="max-w-56 px-4 py-3 text-xs">{p.vedic_qualification ?? '—'}</td>
                <td className="px-4 py-3">{p.base_city}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={p.is_verified_paid ? 'done' : 'waiting'}>{p.is_verified_paid ? 'Paid' : 'Unpaid'}</StatusBadge>
                </td>
                <td className="px-4 py-3">{p.id_proof_path ? <FileText className="h-4 w-4 text-success" aria-label="Uploaded" /> : <span className="text-xs text-danger">Missing</span>}</td>
                <td className="px-4 py-3">
                  <StatusBadge tone={p.verification_status === 'APPROVED' ? 'done' : p.verification_status === 'REJECTED' ? 'cancelled' : 'waiting'}>
                    {VERIFICATION_LABEL[p.verification_status]}
                  </StatusBadge>
                </td>
                <td className="px-4 py-3 text-right">
                  <button type="button" className="btn-outline btn-sm" onClick={() => open(p)}>
                    Review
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
          selected && (
            <>
              <button type="button" className="btn-danger" onClick={() => review('REJECTED')} disabled={busy !== null}>
                {busy === 'REJECTED' ? <Spinner /> : <XCircle className="h-4 w-4" aria-hidden />} Reject
              </button>
              <button type="button" className="btn-primary" onClick={() => review('APPROVED')} disabled={busy !== null}>
                {busy === 'APPROVED' ? <Spinner /> : <CheckCircle2 className="h-4 w-4" aria-hidden />} Approve
              </button>
            </>
          )
        }
      >
        {selected && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <div className="flex items-center gap-3">
                <PriestAvatar name={selected.full_name} url={null} size={56} />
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
                    ['Fee', selected.is_verified_paid ? `Paid ${selected.paid_at ? formatDateTimeIST(selected.paid_at) : ''}` : 'Not paid'],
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
              {!selected.is_verified_paid && (
                <Alert tone="warning" className="mt-4">
                  The onboarding fee is not paid yet — approval only activates the account once the fee is captured.
                </Alert>
              )}
              <label htmlFor="review-notes" className="label mt-4">
                Notes to the Pandit {selected.verification_status !== 'REJECTED' && <span className="font-normal text-muted">(required when rejecting)</span>}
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
