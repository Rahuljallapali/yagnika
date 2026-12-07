import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/data';
import { priestStage } from '@/lib/roles';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestGate } from './PriestGate';

export const metadata: Metadata = { title: 'Pandit verification' };

export default async function PriestPaymentPage() {
  const { user } = await requireRole(['PRIEST'], '/priest/payment');
  const [priest, settings] = await Promise.all([getMyPriest(), getPlatformSettings()]);
  const stage = priestStage(priest);
  if (!priest || stage === 'NO_PROFILE') redirect('/priest/onboarding');
  if (stage === 'ACTIVE') redirect('/priest');

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow="Pandit verification" title="Activate your Yagnika account" />
      <PriestGate userId={user.id} initialPriest={priest} fee={settings.priest_onboarding_fee} />
    </div>
  );
}
