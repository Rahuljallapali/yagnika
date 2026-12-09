'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BadgeCheck, Building2, ExternalLink, FileUp, Landmark, ShieldCheck, Wallet } from 'lucide-react';
import type { PriestKyc } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Alert, Spinner } from '@/components/ui/Feedback';

const MAX_BYTES = 5 * 1024 * 1024;
const ACCEPTED: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png' };
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_RE = /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,64}$/;

type Branch = { state: 'idle' } | { state: 'loading' } | { state: 'found'; bank: string; branch: string } | { state: 'notFound' };

/** Bank and branch for an IFSC from Razorpay's free public lookup (no key needed). */
async function lookupIfsc(ifsc: string): Promise<Branch> {
  try {
    const r = await fetch(`https://ifsc.razorpay.com/${encodeURIComponent(ifsc)}`);
    if (r.status === 404) return { state: 'notFound' };
    if (!r.ok) return { state: 'idle' };
    const d = (await r.json()) as { BANK?: string; BRANCH?: string };
    return d.BANK ? { state: 'found', bank: d.BANK, branch: d.BRANCH ?? '' } : { state: 'notFound' };
  } catch {
    return { state: 'idle' }; // offline / blocked — the server still validates the format
  }
}

/**
 * Pandit KYC & payout account: masked Aadhaar (document + last 4 digits only) and a bank account
 * and/or UPI ID, saved with upsert_my_priest_kyc(). Shows a masked summary once saved.
 */
export function KycForm({ userId, initial, onSaved }: { userId: string; initial: PriestKyc | null; onSaved?: (k: PriestKyc) => void }) {
  const { t, fmt, err: errText } = useI18n();
  const K = t.kyc;
  const router = useRouter();
  const [kyc, setKyc] = useState<PriestKyc | null>(initial);
  const [editing, setEditing] = useState(!initial);
  const [docPath, setDocPath] = useState(initial?.aadhaar_doc_path ?? '');
  const [docName, setDocName] = useState<string | null>(null);
  const [last4, setLast4] = useState(initial?.aadhaar_last4 ?? '');
  const [holder, setHolder] = useState(initial?.account_holder_name ?? '');
  const [account, setAccount] = useState(initial?.account_number ?? '');
  const [account2, setAccount2] = useState(initial?.account_number ?? '');
  const [ifsc, setIfsc] = useState(initial?.ifsc ?? '');
  const [bankName, setBankName] = useState(initial?.bank_name ?? '');
  const [branch, setBranch] = useState<Branch>({ state: 'idle' });
  const [upi, setUpi] = useState(initial?.upi_id ?? '');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // IFSC → bank & branch (only for a well-formed code)
  useEffect(() => {
    const code = ifsc.trim().toUpperCase();
    if (!IFSC_RE.test(code)) return;
    let live = true;
    const timer = window.setTimeout(() => {
      setBranch({ state: 'loading' });
      void lookupIfsc(code).then((b) => {
        if (!live) return;
        setBranch(b);
        if (b.state === 'found') setBankName(b.bank);
      });
    }, 300);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [ifsc]);

  async function upload(file: File) {
    setError(null);
    if (!ACCEPTED[file.type]) return setError(K.fileType);
    if (file.size > MAX_BYTES) return setError(K.fileTooBig);
    setBusy(K.uploading);
    const path = `${userId}/aadhaar-masked-${Date.now()}.${ACCEPTED[file.type]}`;
    const { error: upErr } = await createClient().storage.from('priest-documents').upload(path, file, { contentType: file.type, upsert: false });
    setBusy(null);
    if (upErr) return setError(upErr.message);
    setDocPath(path);
    setDocName(file.name);
  }

  async function viewDoc() {
    if (!docPath) return;
    const { data } = await createClient().storage.from('priest-documents').createSignedUrl(docPath, 300);
    if (data?.signedUrl) window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    const acc = account.replace(/\s/g, '');
    const code = ifsc.trim().toUpperCase();
    const vpa = upi.trim().toLowerCase();
    const anyBank = !!(acc || code || holder.trim());
    if (!docPath) return setError(K.errDoc);
    if (!/^[0-9]{4}$/.test(last4)) return setError(K.errLast4);
    if (anyBank) {
      if (holder.trim().length < 2) return setError(K.errHolder);
      if (!/^[0-9]{9,18}$/.test(acc)) return setError(K.errAccount);
      if (acc !== account2.replace(/\s/g, '')) return setError(K.errAccountMatch);
      if (!IFSC_RE.test(code)) return setError(K.errIfsc);
    }
    if (vpa && !UPI_RE.test(vpa)) return setError(K.errUpi);
    if (!anyBank && !vpa) return setError(K.errPayout);
    setBusy(K.saving);
    const { data, error: rpcErr } = await createClient().rpc('upsert_my_priest_kyc', {
      p_aadhaar_last4: last4,
      p_aadhaar_doc_path: docPath,
      p_account_holder_name: anyBank ? holder.trim() : null,
      p_account_number: anyBank ? acc : null,
      p_ifsc: anyBank ? code : null,
      p_bank_name: anyBank ? bankName.trim() || null : null,
      p_upi_id: vpa || null,
    });
    setBusy(null);
    if (rpcErr) return setError(errText(rpcErr));
    const row = data as PriestKyc;
    setKyc(row);
    setEditing(false);
    setSaved(true);
    onSaved?.(row);
    router.refresh();
  }

  const header = (
    <div>
      <h2 className="flex items-center gap-2 text-xl font-bold">
        <ShieldCheck className="h-5 w-5 text-saffron" aria-hidden /> {K.title}
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">{K.subtitle}</p>
    </div>
  );

  if (!editing && kyc) {
    return (
      <section className="card-arch space-y-4 px-5 pt-7 pb-6 sm:px-7" aria-label={K.title} data-testid="kyc-summary">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {header}
          <span className="badge bg-green-50 text-success ring-1 ring-success/30">
            <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {K.complete}
          </span>
        </div>
        {saved && <Alert tone="success">{K.saved}</Alert>}
        <ul className="space-y-2 text-sm">
          <li className="flex flex-wrap items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-gold-deep" aria-hidden /> {fmt(K.savedAadhaar, { last4: kyc.aadhaar_last4 })}
            <button type="button" className="text-xs font-semibold text-saffron hover:underline" onClick={viewDoc}>
              {K.view}
            </button>
          </li>
          {kyc.account_number && (
            <li className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-gold-deep" aria-hidden /> {fmt(K.savedBank, { bank: kyc.bank_name ?? kyc.ifsc ?? '', last4: kyc.account_number.slice(-4) })}
              <span className="text-xs text-muted">· {kyc.ifsc}</span>
            </li>
          )}
          {kyc.upi_id && (
            <li className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-gold-deep" aria-hidden /> {fmt(K.savedUpi, { upi: kyc.upi_id })}
            </li>
          )}
        </ul>
        <button type="button" className="btn-outline btn-sm" onClick={() => setEditing(true)}>
          {K.edit}
        </button>
      </section>
    );
  }

  return (
    <form onSubmit={save} noValidate className="card-arch space-y-6 px-5 pt-7 pb-6 sm:px-7" aria-label={K.title} data-testid="kyc-form">
      {header}
      <p className="rounded-xl bg-sand/70 px-3.5 py-2.5 text-sm text-sandalwood-soft">{K.why}</p>

      <fieldset className="space-y-3">
        <legend className="font-bold text-sandalwood">{K.aadhaarTitle}</legend>
        <details className="rounded-xl border border-line bg-white/70 px-3.5 py-2.5 text-sm text-sandalwood-soft" open={!initial}>
          <summary className="cursor-pointer font-semibold text-sandalwood">{K.howToTitle}</summary>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            {K.howTo.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <a href="https://myaadhaar.uidai.gov.in/" target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 font-semibold text-saffron hover:underline">
            myaadhaar.uidai.gov.in <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        </details>
        <div className="flex flex-wrap items-center gap-3">
          <input
            ref={fileRef}
            id="kyc-doc"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void upload(f);
            }}
          />
          <button type="button" className="btn-outline btn-sm" onClick={() => fileRef.current?.click()} disabled={busy !== null}>
            <FileUp className="h-4 w-4" aria-hidden /> {docPath ? K.replace : K.upload}
          </button>
          {docPath && (
            <span className="inline-flex items-center gap-1 text-sm text-success">
              <BadgeCheck className="h-4 w-4" aria-hidden /> {K.uploaded}
              {docName ? <span className="text-muted"> · {docName}</span> : null}
              <button type="button" className="ml-1 text-xs font-semibold text-saffron hover:underline" onClick={viewDoc}>
                {K.view}
              </button>
            </span>
          )}
        </div>
        <p className="hint">{K.fileHint}</p>
        <div className="max-w-xs">
          <label htmlFor="kyc-last4" className="label">
            {K.last4}
          </label>
          <input
            id="kyc-last4"
            className="input font-mono tracking-[0.4em]"
            inputMode="numeric"
            autoComplete="off"
            maxLength={4}
            placeholder="••••"
            value={last4}
            onChange={(e) => setLast4(e.target.value.replace(/\D/g, '').slice(0, 4))}
          />
          <p className="hint">{K.last4Hint}</p>
        </div>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="font-bold text-sandalwood">{K.payoutTitle}</legend>
        <p className="text-sm text-sandalwood-soft">{K.payoutText}</p>
        <div className="rounded-xl border border-line bg-white/70 p-3.5">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-semibold text-sandalwood">
            <Landmark className="h-4 w-4 text-gold-deep" aria-hidden /> {K.bank}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="kyc-holder" className="label">
                {K.holder}
              </label>
              <input id="kyc-holder" className="input" autoComplete="name" maxLength={120} value={holder} onChange={(e) => setHolder(e.target.value)} />
            </div>
            <div>
              <label htmlFor="kyc-acc" className="label">
                {K.account}
              </label>
              <input id="kyc-acc" className="input font-mono" inputMode="numeric" autoComplete="off" maxLength={18} value={account} onChange={(e) => setAccount(e.target.value.replace(/\D/g, ''))} />
            </div>
            <div>
              <label htmlFor="kyc-acc2" className="label">
                {K.accountConfirm}
              </label>
              <input
                id="kyc-acc2"
                className="input font-mono"
                inputMode="numeric"
                autoComplete="off"
                maxLength={18}
                value={account2}
                onChange={(e) => setAccount2(e.target.value.replace(/\D/g, ''))}
                onPaste={(e) => e.preventDefault()}
              />
              {account2 && account !== account2 && <p className="hint text-danger">{K.errAccountMatch}</p>}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="kyc-ifsc" className="label">
                {K.ifsc}
              </label>
              <input
                id="kyc-ifsc"
                className="input max-w-xs font-mono uppercase"
                autoComplete="off"
                maxLength={11}
                value={ifsc}
                onChange={(e) => {
                  setIfsc(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''));
                  setBranch({ state: 'idle' });
                }}
              />
              <p className="hint" aria-live="polite" data-testid="kyc-branch">
                {branch.state === 'loading' ? (
                  <Spinner label={K.ifscLooking} />
                ) : branch.state === 'found' ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-success">
                    <Building2 className="h-3.5 w-3.5" aria-hidden /> {branch.bank}
                    {branch.branch ? `, ${branch.branch}` : ''}
                  </span>
                ) : branch.state === 'notFound' ? (
                  <span className="text-danger">{K.ifscNotFound}</span>
                ) : (
                  K.ifscHint
                )}
              </p>
            </div>
          </div>
        </div>
        <div className="max-w-sm">
          <label htmlFor="kyc-upi" className="label flex items-center gap-1.5">
            <Wallet className="h-4 w-4 text-gold-deep" aria-hidden /> {K.upi} <span className="font-normal text-muted">{t.common.optionalParen}</span>
          </label>
          <input id="kyc-upi" className="input" autoComplete="off" inputMode="email" placeholder={K.upiHint} value={upi} onChange={(e) => setUpi(e.target.value.trim())} />
        </div>
      </fieldset>

      {error && <Alert tone="error">{error}</Alert>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" className="btn-primary" disabled={busy !== null}>
          {busy ? <Spinner label={busy} /> : K.save}
        </button>
        {kyc && (
          <button type="button" className="btn-ghost" onClick={() => setEditing(false)} disabled={busy !== null}>
            {t.common.cancel}
          </button>
        )}
      </div>
    </form>
  );
}
