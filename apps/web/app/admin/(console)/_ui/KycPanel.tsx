'use client';

import { useState } from 'react';
import { Copy, FileText, Landmark, ShieldCheck, Wallet } from 'lucide-react';
import { formatDateTimeIST, type PriestKyc } from '@yagnika/shared';
import { Alert } from '@/components/ui/Feedback';
import { DocumentViewer } from './DocumentViewer';

const RECENT_MS = 7 * 24 * 3600 * 1000;
const nowMs = () => Date.now();

/** Accepts the embedded `priest_kyc` value from PostgREST (object, one-element array or null). */
export function kycOf(v: PriestKyc | PriestKyc[] | null | undefined): PriestKyc | null {
  if (!v) return null;
  return Array.isArray(v) ? (v[0] ?? null) : v;
}

function CopyValue({ value, mono = true }: { value: string; mono?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <span className="inline-flex items-center gap-1.5">
      <span className={mono ? 'font-mono' : undefined}>{value}</span>
      <button
        type="button"
        className="text-muted hover:text-saffron"
        aria-label={`Copy ${value}`}
        onClick={() => {
          void navigator.clipboard.writeText(value).then(() => {
            setDone(true);
            setTimeout(() => setDone(false), 1500);
          });
        }}
      >
        <Copy className="h-3.5 w-3.5" aria-hidden />
      </button>
      {done && <span className="text-[11px] text-success">Copied</span>}
    </span>
  );
}

/** Admin view of a Pandit's KYC: masked Aadhaar (document + last 4), bank account / UPI. */
export function KycPanel({ kyc, compact = false }: { kyc: PriestKyc | null; compact?: boolean }) {
  const [showDoc, setShowDoc] = useState(false);
  if (!kyc) {
    return (
      <Alert tone="warning" title="KYC missing">
        No masked Aadhaar or payout account yet. The Pandit can’t be approved or activated until they add it (Pandit → status page or profile → KYC &amp; payout account).
      </Alert>
    );
  }
  const changedRecently = nowMs() - new Date(kyc.payout_changed_at).getTime() < RECENT_MS;
  return (
    <div className="space-y-3 text-sm" data-testid="admin-kyc">
      {changedRecently && (
        <Alert tone="warning">
          <span className="font-semibold">Payout details added or changed on {formatDateTimeIST(kyc.payout_changed_at)}</span>
          <span className="block">Confirm the change with the Pandit (in-app chat or their registered phone) before sending money.</span>
        </Alert>
      )}
      <dl className={compact ? 'grid gap-2' : 'grid gap-2 sm:grid-cols-2'}>
        <div className="rounded-lg bg-sand/50 px-3 py-2">
          <dt className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-gold-deep uppercase">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Aadhaar (masked)
          </dt>
          <dd className="text-sandalwood">
            •••• •••• {kyc.aadhaar_last4}{' '}
            <button type="button" className="ml-1 inline-flex items-center gap-1 text-xs font-semibold text-saffron hover:underline" onClick={() => setShowDoc((s) => !s)}>
              <FileText className="h-3.5 w-3.5" aria-hidden /> {showDoc ? 'Hide document' : 'Open document'}
            </button>
          </dd>
        </div>
        {kyc.account_number && (
          <div className="rounded-lg bg-sand/50 px-3 py-2">
            <dt className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-gold-deep uppercase">
              <Landmark className="h-3.5 w-3.5" aria-hidden /> Bank account
            </dt>
            <dd className="space-y-0.5 text-sandalwood">
              <span className="block font-semibold">{kyc.account_holder_name}</span>
              <span className="block">
                A/c <CopyValue value={kyc.account_number} />
              </span>
              <span className="block">
                IFSC <CopyValue value={kyc.ifsc ?? ''} />
                {kyc.bank_name ? <span className="text-muted"> · {kyc.bank_name}</span> : null}
              </span>
            </dd>
          </div>
        )}
        {kyc.upi_id && (
          <div className="rounded-lg bg-sand/50 px-3 py-2">
            <dt className="flex items-center gap-1 text-[11px] font-semibold tracking-wide text-gold-deep uppercase">
              <Wallet className="h-3.5 w-3.5" aria-hidden /> UPI
            </dt>
            <dd className="text-sandalwood">
              <CopyValue value={kyc.upi_id} />
            </dd>
          </div>
        )}
      </dl>
      <p className="text-xs text-muted">
        Updated {formatDateTimeIST(kyc.updated_at)} · payout details last changed {formatDateTimeIST(kyc.payout_changed_at)}
      </p>
      {showDoc && <DocumentViewer key={kyc.aadhaar_doc_path} path={kyc.aadhaar_doc_path} label="Masked Aadhaar" />}
    </div>
  );
}
