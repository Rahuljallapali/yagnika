import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getMyPriest, requireRole } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { localized } from '@yagnika/shared';
import { priestStage } from '@/lib/roles';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestProfileForm } from '@/components/priest/PriestProfileForm';
import { OnboardingSteps } from '@/components/priest/OnboardingSteps';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.priestOnboarding };
}

export default async function PriestOnboardingPage() {
  const { user, profile } = await requireRole(['PRIEST'], '/priest/onboarding');
  const [priest, poojas, { locale, t }] = await Promise.all([getMyPriest(), getActivePoojas(), getI18n()]);
  const F = t.priestForm;
  if (priestStage(priest) === 'ACTIVE') redirect('/priest/profile');

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading
        as="h1"
        eyebrow={F.onboardEyebrow}
        title={priest ? F.onboardTitleEdit : F.onboardTitleNew}
        subtitle={F.onboardSubtitle}
      />
      <OnboardingSteps current={0} />
      <div className="mt-8">
        <PriestProfileForm
          mode="onboarding"
          userId={user.id}
          priest={priest}
          defaults={{ full_name: profile.full_name ?? '', phone: profile.phone ?? '' }}
          avatarUrl={profile.avatar_url}
          poojas={poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }))}
        />
      </div>
    </div>
  );
}
