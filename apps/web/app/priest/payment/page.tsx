import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CheckCircle2, Circle } from 'lucide-react';
import type { PriestKyc } from '@yagnika/shared';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/data';
import { priestStage } from '@/lib/roles';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { KycForm } from '@/components/priest/KycForm';
import { PriestGate } from './PriestGate';
import { DeleteAccount } from '@/components/account/DeleteAccount';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.priestVerification };
}

export default async function PriestPaymentPage() {
  const { supabase, user } = await requireRole(['PRIEST'], '/priest/payment');
  const [priest, settings] = await Promise.all([getMyPriest(), getPlatformSettings()]);
  const stage = priestStage(priest);
  if (!priest || stage === 'NO_PROFILE') redirect('/priest/onboarding');
  if (stage === 'ACTIVE') redirect('/priest');

  const [{ t }, { data: kycRow }] = await Promise.all([getI18n(), supabase.from('priest_kyc').select('*').eq('priest_id', user.id).maybeSingle()]);
  const kyc = (kycRow as PriestKyc | null) ?? null;
  const K = t.kyc;
  const checklist = [
    { label: K.checkProfile, done: !!priest.id_proof_path },
    { label: K.checkPhone, done: /^[6-9][0-9]{9}$/.test(priest.phone ?? '') },
    { label: K.checkKyc, done: !!kyc, href: '#kyc' },
    { label: K.checkFee, done: priest.is_verified_paid },
  ];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {/* A suspended Pandit sees only the suspension notice (it carries its own heading). */}
      {stage !== 'SUSPENDED' && <SectionHeading as="h1" eyebrow={t.gate.eyebrow} title={t.gate.title} />}
      {stage !== 'SUSPENDED' && (
        <section className="card mt-6 px-5 py-4" aria-labelledby="checklist-h" data-testid="kyc-checklist">
          <h2 id="checklist-h" className="text-sm font-bold tracking-widest text-saffron-dark uppercase">
            {K.checklistTitle}
          </h2>
          <ul className="mt-2 grid gap-1.5 text-sm sm:grid-cols-2">
            {checklist.map((c) => (
              <li key={c.label} className={c.done ? 'flex items-center gap-2 text-success' : 'flex items-center gap-2 text-sandalwood-soft'}>
                {c.done ? <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> : <Circle className="h-4 w-4 shrink-0" aria-hidden />}
                {!c.done && c.href ? (
                  <a href={c.href} className="font-semibold text-saffron hover:underline">
                    {c.label}
                  </a>
                ) : (
                  c.label
                )}
                <span className="sr-only">{c.done ? '✓' : '—'}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <PriestGate userId={user.id} initialPriest={priest} fee={settings.priest_onboarding_fee} />
      {stage !== 'SUSPENDED' && (
        <div id="kyc" className="mt-10 scroll-mt-24">
          <KycForm userId={user.id} initial={kyc} />
        </div>
      )}
      {/* Pandits who aren't active (applied, rejected, suspended) can still delete their account here. */}
      <div className="mt-12">
        <DeleteAccount role="PRIEST" />
      </div>
    </div>
  );
}
