import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { priestStage } from '@/lib/roles';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestProfileForm } from '@/components/priest/PriestProfileForm';
import { OnboardingSteps } from '@/components/priest/OnboardingSteps';

export const metadata: Metadata = { title: 'Pandit onboarding' };

export default async function PriestOnboardingPage() {
  const { user, profile } = await requireRole(['PRIEST'], '/priest/onboarding');
  const [priest, poojas] = await Promise.all([getMyPriest(), getActivePoojas()]);
  if (priestStage(priest) === 'ACTIVE') redirect('/priest/profile');

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading
        as="h1"
        eyebrow="Become a Yagnika Pandit"
        title={priest ? 'Update your Pandit profile' : 'Tell devotees about your training'}
        subtitle="Your profile is reviewed by our team before you start receiving leads. Devotees see your name, qualifications, languages and reviews — never your phone number until a booking is accepted."
      />
      <OnboardingSteps current={0} />
      <div className="mt-8">
        <PriestProfileForm
          mode="onboarding"
          userId={user.id}
          priest={priest}
          defaults={{ full_name: profile.full_name ?? '', phone: profile.phone ?? '' }}
          poojas={poojas.map((p) => ({ slug: p.slug, name: p.name }))}
        />
      </div>
    </div>
  );
}
