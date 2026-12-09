'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, CheckCircle2, FileWarning, Hourglass, IndianRupee, Pencil, ShieldAlert, ShieldCheck, Wallet } from 'lucide-react';
import { formatINR, type Priest } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import { createClient } from '@/lib/supabase/client';
import { priestStage } from '@/lib/roles';
import { usePayment } from '@/components/payments/usePayment';
import { UpiStatusNote, useUpiStatus } from '@/components/payments/useUpiStatus';
import { OnboardingSteps } from '@/components/priest/OnboardingSteps';
import { Alert } from '@/components/ui/Feedback';
import { Diya } from '@/components/brand/Diya';

/**
 * The Pandit activation gate: onboarding fee → wait for the webhook to flip is_verified_paid →
 * admin review (PENDING / REJECTED) → active. Watches the priests row via realtime + polling.
 */
export function PriestGate({ userId, initialPriest, fee }: { userId: string; initialPriest: Priest; fee: number }) {
  const supabase = createClient();
  const { locale, t, fmt } = useI18n();
  const G = t.gate;
  const router = useRouter();
  const [priest, setPriest] = useState<Priest>(initialPriest);
  const [awaitingActivation, setAwaitingActivation] = useState(false);
  const stage = priestStage(priest);

  const refetch = useCallback(async () => {
    const { data } = await supabase.from('priests').select('*').eq('id', userId).maybeSingle();
    if (data) setPriest(data as Priest);
  }, [supabase, userId]);

  const [upiKey, setUpiKey] = useState(0);
  const razorpay = usePayment({
    onCaptured: () => {
      setAwaitingActivation(true);
      void refetch();
    },
    onUpiSubmitted: () => setUpiKey((k) => k + 1),
  });
  const upiFee = useUpiStatus({ purpose: 'PRIEST_ONBOARDING', userId }, `${upiKey}-${priest.updated_at}`);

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
      {stage !== 'SUSPENDED' && <OnboardingSteps current={currentStep} />}

      <div className="mt-8">
        {stage === 'SUSPENDED' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center" aria-live="polite">
            <ShieldAlert className="mx-auto h-12 w-12 text-danger" aria-hidden />
            <h1 className="mt-3 text-2xl font-bold">{G.suspendedTitle}</h1>
            <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">{G.suspendedText}</p>
            {priest.verification_notes && (
              <div className="mx-auto mt-4 max-w-md rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-left text-sm text-red-900">
                <p className="font-semibold">{G.suspendedNotes}</p>
                <p className="mt-1 whitespace-pre-line">{priest.verification_notes}</p>
              </div>
            )}
            <Link href="/priest/earnings" className="btn-outline mt-6">
              <Wallet className="h-4 w-4" aria-hidden /> {G.viewEarnings}
            </Link>
          </section>
        )}

        {stage === 'UNPAID' && !awaitingActivation && (
          <section className="card-arch px-6 pt-8 pb-6 text-center">
            <ShieldCheck className="mx-auto h-12 w-12 text-saffron" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">{G.feeTitle}</h2>
            <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">
              {G.feeText}
            </p>
            <p className="mt-5 font-heading text-4xl font-bold text-vermilion">{formatINR(fee)}</p>
            {(upiFee.pending || upiFee.rejected) && <UpiStatusNote status={upiFee} kind="fee" className="mx-auto mt-4 max-w-md text-left" />}
            {!upiFee.pending && (
              <button
                type="button"
                className="btn-primary mt-6 min-w-60"
                disabled={razorpay.busy}
                onClick={() => razorpay.pay({ purpose: 'PRIEST_ONBOARDING' }, { amount: fee, note: 'Pandit joining fee' })}
              >
                <IndianRupee className="h-4 w-4" aria-hidden /> {fmt(G.pay, { amount: formatINR(fee) })}
              </button>
            )}
            <p className="mt-3 text-xs text-muted">{G.razorpay}</p>
            <Link href="/priest/onboarding" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
              <Pencil className="h-3.5 w-3.5" aria-hidden /> {G.editFirst}
            </Link>
          </section>
        )}

        {stage === 'UNPAID' && awaitingActivation && (
          <section className="card-arch flex flex-col items-center px-6 pt-8 pb-6 text-center" aria-live="polite">
            <Diya size={64} label={G.activating} />
            <h2 className="mt-4 text-xl font-bold">{G.activating}</h2>
            <p className="mt-1 text-sm text-sandalwood-soft">{G.activatingText}</p>
          </section>
        )}

        {stage === 'PENDING' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center" aria-live="polite">
            <Hourglass className="mx-auto h-12 w-12 text-gold-deep" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">{G.reviewTitle}</h2>
            <p className="mx-auto mt-2 max-w-md text-sandalwood-soft">
              {G.reviewText}
              {priest.paid_at ? ` ${fmt(G.paidOn, { date: formatDateTimeL(priest.paid_at, locale) })}` : ''}
            </p>
            {!priest.id_proof_path && (
              <Alert tone="warning" className="mt-5 text-left" title={G.idMissing}>
                {G.idMissingText}{' '}
                <Link href="/priest/onboarding" className="font-semibold underline">
                  {G.uploadNow}
                </Link>
              </Alert>
            )}
            <Link href="/priest/onboarding" className="btn-outline btn-sm mt-6">
              <Pencil className="h-3.5 w-3.5" aria-hidden /> {G.update}
            </Link>
          </section>
        )}

        {stage === 'REJECTED' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center">
            <FileWarning className="mx-auto h-12 w-12 text-danger" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">{G.rejectedTitle}</h2>
            <div className="mx-auto mt-4 max-w-md rounded-xl border border-danger/30 bg-red-50 px-4 py-3 text-left text-sm text-red-900">
              <p className="font-semibold">{G.notes}</p>
              <p className="mt-1 whitespace-pre-line">{priest.verification_notes ?? G.noNotes}</p>
            </div>
            <p className="mx-auto mt-4 max-w-md text-sm text-sandalwood-soft">
              {G.rejectedText}
            </p>
            <Link href="/priest/onboarding" className="btn-primary mt-6">
              {G.reupload}
            </Link>
          </section>
        )}

        {stage === 'ACTIVE' && (
          <section className="card-arch px-6 pt-8 pb-6 text-center" aria-live="polite">
            <CheckCircle2 className="mx-auto h-12 w-12 text-success" aria-hidden />
            <h2 className="mt-3 text-2xl font-bold">{G.verified}</h2>
            <p className="mt-2 inline-flex items-center gap-1 text-sandalwood-soft">
              <BadgeCheck className="h-4 w-4 text-success" aria-hidden /> {G.taking}
            </p>
            <div className="mt-5">
              <Link href="/priest" className="btn-primary">
                {G.openRadar}
              </Link>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
