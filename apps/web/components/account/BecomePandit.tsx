'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Flame } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner } from '@/components/ui/Feedback';

/**
 * Devotee profile → "Become a Pandit": switches this account to Pandit (one-way, become_priest RPC)
 * and continues to Pandit onboarding + KYC. The "Become a Pandit" links elsewhere land here
 * (#become-pandit) when a devotee is already signed in.
 */
export function BecomePandit() {
  const { t, err } = useI18n();
  const router = useRouter();
  const R = t.role;
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function switchNow() {
    setBusy(true);
    setError(null);
    const { error: rpcErr } = await createClient().rpc('become_priest');
    if (rpcErr) {
      setBusy(false);
      setOpen(false);
      setError(err(rpcErr));
      return;
    }
    // refresh() so the header and other server components pick up the new role too
    router.replace('/priest/onboarding');
    router.refresh();
  }

  return (
    <section id="become-pandit" aria-labelledby="become-pandit-title" className="scroll-mt-24 rounded-2xl border border-saffron/40 bg-sand p-5 sm:p-6">
      <p className="text-xs font-bold tracking-widest text-saffron uppercase">{R.becomeEyebrow}</p>
      <h2 id="become-pandit-title" className="mt-1 flex items-center gap-2 text-xl font-bold text-sandalwood">
        <Flame className="h-5 w-5 text-saffron" aria-hidden /> {R.becomeTitle}
      </h2>
      <p className="mt-1 text-sm text-sandalwood-soft">{R.becomeText}</p>
      {error && (
        <div className="mt-3">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <button type="button" className="btn-primary mt-4" onClick={() => setOpen(true)}>
        {R.becomeCta} <ArrowRight className="h-4 w-4" aria-hidden />
      </button>

      <Modal
        open={open}
        onClose={() => !busy && setOpen(false)}
        title={R.becomeConfirmTitle}
        dismissible={!busy}
        footer={
          <>
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)} disabled={busy}>
              {t.common.cancel}
            </button>
            <button type="button" className="btn-primary" onClick={switchNow} disabled={busy}>
              {busy ? <Spinner label={R.becoming} /> : R.becomeConfirm}
            </button>
          </>
        }
      >
        <p className="text-sm text-sandalwood-soft">{R.becomeConfirmText}</p>
      </Modal>
    </section>
  );
}
