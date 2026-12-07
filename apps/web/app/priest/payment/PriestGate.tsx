'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, CheckCircle2, FileWarning, Hourglass, IndianRupee, Pencil, ShieldCheck } from 'lucide-react';
import { formatDateTimeIST, formatINR, type Priest } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { priestStage } from '@/lib/roles';
import { useRazorpay } from '@/components/payments/useRazorpay';
import { OnboardingSteps } from '@/components/priest/OnboardingSteps';
import { Alert } from '@/components/ui/Feedback';
import { Diya } from '@/components/brand/Diya';

/**
 * The Pandit activation gate: onboarding fee → wait for the webhook to flip is_verified_paid →
 * admin review (PENDING / REJECTED) → active. Watches the priests row via realtime + polling.
 */
export function PriestGate({ userId, initialPriest, fee }: { userId: string; initialPriest: Priest; fee: number }) {
  const supabase = createClient();
  const router = useRouter();
  const [priest, setPriest] = useState<Priest>(initialPriest);
  const [awaitingActivation, setAwaitingActivation] = useState(false);
  const stage = priestStage(priest);

  const refetch = useCallback(async () => {
    const { data } = await supabase.from('priests').select('*').eq('id', userId).maybeSingle();
    if (data) setPriest(data as Priest);
  }, [supabase, userId]);

  const razorpay = useRazorpay({
    onCaptured: () => {
      setAwaitingActivation(true);
      void refetch();
    },
  });

  useEffect(() => {
    const channel = supabase
      .channel(`priest-${userId}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'priests', filter: `id=eq.${userId}` }, (payload) => setPriest(payload.new as Priest))
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [supabase, userId]);

  // Polling fallback: fast while waiting for the paid flag, slow while under review.
  useEffect(() => {
    if (stage === 'ACTIVE') return;
    const fast = awaitingActivation && !priest.is_verified_paid;
    const t = window.setInterval(refetch, fast ? 3000 : 20000);
    return () => window.clearInterval(t);
  }, [stage, awaitingActivation, priest.is_verified_paid, refetch]);

  // `awaitingActivation` only affects the UNPAID view, so once the paid flag flips it is moot.
  useEffect(() => {
    if (stage === 'ACTIVE') {
      const t = window.setTimeout(() => router.push('/priest'), 2500);
      return () => window.clearTimeout(t);
    }
  }, [stage, router]);

  const currentStep = stage === 'UNPAID' ? 1 : stage === 'ACTIVE' ? 3 : 2;

  return (
    <div>
      {razorpay.dialog}
      <OnboardingSteps current={currentStep} />

      <div className="mt-8">
        {stage === 'UNPAID' && !awaitingActivation && (
          <section className="card-arch px-6 pt-8 pb-6 text-center">
            <ShieldCheck className="mx-auto h-12 w-12 text-saffron" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">One-time verification fee</h2>
            <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">
              Covers background and credential verification of your Vedic training and ID. Paid once — your profile then goes to our review team.
            </p>
            <p className="mt-5 font-heading text-4xl font-bold text-vermilion">{formatINR(fee)}</p>
            <button type="button" className="btn-primary mt-6 min-w-60" disabled={razorpay.busy} onClick={() => razorpay.pay({ purpose: 'PRIEST_ONBOARDING' })}>
              <IndianRupee className="h-4 w-4" aria-hidden /> Pay {formatINR(fee)} securely
            </button>
            <p className="mt-3 text-xs text-muted">Payments are processed by Razorpay. UPI, cards and net-banking accepted.</p>
            <Link href="/priest/onboarding" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
              <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit profile before paying
            </Link>
          </section>
        )}

        {stage === 'UNPAID' && awaitingActivation && (
          <section className="card-arch flex flex-col items-center px-6 pt-8 pb-6 text-center" aria-live="polite">
            <Diya size={64} label="Activating" />
            <h2 className="mt-4 text-xl font-bold">Payment received — activating your account…</h2>
            <p className="mt-1 text-sm text-sandalwood-soft">This usually takes a few seconds. You can keep this page open.</p>
          </section>
        )}

        {stage === 'PENDING' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center" aria-live="polite">
            <Hourglass className="mx-auto h-12 w-12 text-gold-deep" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">Under admin review</h2>
            <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">
              Your fee is paid{priest.paid_at ? ` (${formatDateTimeIST(priest.paid_at)})` : ''} and your credentials are with our verification team. You’ll be activated here automatically once approved.
            </p>
            {!priest.id_proof_path && (
              <Alert tone="warning" className="mt-5 text-left" title="ID proof missing">
                Upload your ID proof so the team can complete the review.{' '}
                <Link href="/priest/onboarding" className="font-semibold underline">
                  Upload now
                </Link>
              </Alert>
            )}
            <Link href="/priest/onboarding" className="btn-outline btn-sm mt-6">
              <Pencil className="h-3.5 w-3.5" aria-hidden /> Update profile
            </Link>
          </section>
        )}

        {stage === 'REJECTED' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center">
            <FileWarning className="mx-auto h-12 w-12 text-danger" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">Verification not approved</h2>
            <div className="mx-auto mt-4 max-w-md rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-left text-sm text-red-900">
              <p className="font-semibold">Reviewer notes</p>
              <p className="mt-1 whitespace-pre-line">{priest.verification_notes ?? 'No notes were provided. Please contact support.'}</p>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-sandalwood-soft">
              Correct your details and re-upload a clear ID proof — your profile goes straight back into the review queue. No additional fee is needed.
            </p>
            <Link href="/priest/onboarding" className="btn-primary mt-6">
              Re-upload ID proof
            </Link>
          </section>
        )}

        {stage === 'ACTIVE' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center" aria-live="polite">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">You’re verified 🙏</h2>
            <p className="mt-2 inline-flex items-center gap-1 text-sandalwood-soft">
              <BadgeCheck className="h-4 w-4 text-success" aria-hidden /> Taking you to your leads radar…
            </p>
            <div className="mt-5">
              <Link href="/priest" className="btn-primary">
                Open leads radar
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
