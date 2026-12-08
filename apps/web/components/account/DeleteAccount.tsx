'use client';

import Link from 'next/link';
import { useState } from 'react';
import { AlertOctagon, ArrowRight, Check, RefreshCw, Trash2, X } from 'lucide-react';
import type { AccountDeletionBlocker } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { functionErrorMessage } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

const CONFIRM_WORD = 'DELETE';

/**
 * Profile "danger zone": explains what is deleted and kept, checks what still blocks deletion
 * (my_account_deletion_blockers), then deletes through the delete-account Edge Function.
 * Not rendered for admins (they are demoted first).
 */
export function DeleteAccount({ role }: { role: 'USER' | 'PRIEST' }) {
  const { t, locale } = useI18n();
  const D = t.deleteAccount;
  const [open, setOpen] = useState(false);
  const [blockers, setBlockers] = useState<AccountDeletionBlocker[] | null>(null);
  const [checking, setChecking] = useState(false);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function check() {
    setChecking(true);
    setError(null);
    const { data, error: err } = await createClient().rpc('my_account_deletion_blockers');
    setChecking(false);
    if (err) {
      setError(await functionErrorMessage(err, locale));
      setBlockers([]);
      return;
    }
    setBlockers((data ?? []) as AccountDeletionBlocker[]);
  }

  function openDialog() {
    setOpen(true);
    setTyped('');
    setBlockers(null);
    void check();
  }

  async function remove() {
    if (typed !== CONFIRM_WORD) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    const { error: err } = await supabase.functions.invoke('delete-account', { body: { confirm: CONFIRM_WORD } });
    if (err) {
      const ctx = (err as { context?: Response }).context;
      if (ctx && typeof ctx.clone === 'function' && ctx.status === 409) {
        // Something opened in the meantime (new booking, refund…) — show the current reasons.
        const body = (await ctx.clone().json().catch(() => null)) as { reasons?: AccountDeletionBlocker[] } | null;
        setBusy(false);
        setTyped('');
        if (body?.reasons?.length) setBlockers(body.reasons);
        else await check();
        return;
      }
      setBusy(false);
      setError(await functionErrorMessage(err, locale));
      return;
    }
    // The sign-in no longer exists on the server; clear this browser's session and say goodbye.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    window.location.replace('/account-deleted');
  }

  const fix: Partial<Record<AccountDeletionBlocker, { href: string; label: string }>> = {
    ACTIVE_BOOKINGS: role === 'PRIEST' ? { href: '/priest/jobs', label: D.openJobs } : { href: '/user', label: D.openBookings },
    ACTIVE_ORDERS: { href: '/user/orders', label: D.openOrders },
    PAYOUT_DUE: { href: '/contact', label: D.contactSupport },
  };
  const blockerText = (b: AccountDeletionBlocker) => (b === 'ACTIVE_BOOKINGS' && role === 'PRIEST' ? D.blockers.ACTIVE_BOOKINGS_PRIEST : D.blockers[b]);
  const ready = blockers !== null && blockers.length === 0;

  return (
    <section aria-labelledby="danger-title" className="rounded-2xl border border-danger/30 bg-red-50/40 p-5 sm:p-6">
      <p className="text-xs font-bold tracking-widest text-danger uppercase">{D.dangerEyebrow}</p>
      <h2 id="danger-title" className="mt-1 text-xl font-bold text-sandalwood">
        {D.dangerTitle}
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">{D.dangerText}</p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" className="btn-outline border-danger/50 text-danger hover:bg-red-50" onClick={openDialog}>
          <Trash2 className="h-4 w-4" aria-hidden /> {D.deleteButton}
        </button>
        <Link href="/account-deletion" className="text-sm font-semibold text-saffron hover:underline">
          {D.learnMore}
        </Link>
      </div>

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={D.dialogTitle}
        size="lg"
        dismissible={!busy}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
              {t.common.cancel}
            </button>
            {ready && (
              <button type="button" className="btn-secondary" onClick={remove} disabled={busy || typed !== CONFIRM_WORD}>
                {busy ? <Spinner label={D.deleting} /> : <Trash2 className="h-4 w-4" aria-hidden />} {!busy && D.confirmButton}
              </button>
            )}
          </>
        }
      >
        <div className="space-y-4 text-sm">
          {blockers === null || checking ? (
            <p className="py-2 text-muted">
              <Spinner label={D.checking} />
            </p>
          ) : blockers.length > 0 ? (
            <div className="space-y-3">
              <Alert tone="warning" title={D.blockedIntro} />
              <ul className="space-y-2">
                {blockers.map((b) => (
                  <li key={b} className="flex gap-3 rounded-xl border border-line bg-white/80 px-3.5 py-3">
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-saffron-dark" aria-hidden />
                    <div className="min-w-0">
                      <p className="text-sandalwood">{blockerText(b)}</p>
                      {fix[b] && (
                        <Link href={fix[b]!.href} className="mt-1 inline-flex items-center gap-1 font-semibold text-saffron hover:underline">
                          {fix[b]!.label} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn-ghost btn-sm" onClick={() => void check()}>
                <RefreshCw className="h-4 w-4" aria-hidden /> {D.recheck}
              </button>
            </div>
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="font-bold text-danger">{D.deletedTitle}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {D.deletedItems.map((it) => (
                      <li key={it} className="flex gap-2 text-sandalwood-soft">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-hidden /> {it}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h3 className="font-bold text-sandalwood">{D.keptTitle}</h3>
                  <ul className="mt-2 space-y-1.5">
                    {D.keptItems.map((it) => (
                      <li key={it} className="flex gap-2 text-sandalwood-soft">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> {it}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <div className="rounded-xl border border-danger/30 bg-red-50/60 p-3.5">
                <label htmlFor="delete-confirm" className="label">
                  {D.typeLabel}
                </label>
                <input
                  id="delete-confirm"
                  className="input font-mono tracking-widest"
                  value={typed}
                  onChange={(e) => setTyped(e.target.value.trim())}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  lang="en"
                  placeholder={CONFIRM_WORD}
                  aria-describedby="delete-confirm-hint"
                  disabled={busy}
                />
                <p id="delete-confirm-hint" className="hint">
                  {D.typeHint}
                </p>
              </div>
            </>
          )}
          {error && <Alert tone="error">{error}</Alert>}
        </div>
      </Modal>
    </section>
  );
}
