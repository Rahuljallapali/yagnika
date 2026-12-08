import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/data';
import { priestStage } from '@/lib/roles';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestGate } from './PriestGate';
import { DeleteAccount } from '@/components/account/DeleteAccount';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.priestVerification };
}

export default async function PriestPaymentPage() {
  const { user } = await requireRole(['PRIEST'], '/priest/payment');
  const [priest, settings] = await Promise.all([getMyPriest(), getPlatformSettings()]);
  const stage = priestStage(priest);
  if (!priest || stage === 'NO_PROFILE') redirect('/priest/onboarding');
  if (stage === 'ACTIVE') redirect('/priest');

  const { t } = await getI18n();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      {/* A suspended Pandit sees only the suspension notice (it carries its own heading). */}
      {stage !== 'SUSPENDED' && <SectionHeading as="h1" eyebrow={t.gate.eyebrow} title={t.gate.title} />}
      <PriestGate userId={user.id} initialPriest={priest} fee={settings.priest_onboarding_fee} />
      {/* Pandits who aren't active (applied, rejected, suspended) can still delete their account here. */}
      <div className="mt-12">
        <DeleteAccount role="PRIEST" />
      </div>
    </div>
  );
}
