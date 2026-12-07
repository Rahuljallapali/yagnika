import type { Metadata } from 'next';
import { BadgeCheck, Star } from 'lucide-react';
import { VERIFICATION_LABEL } from '@yagnika/shared';
import { requireActivePriest } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestProfileForm } from '@/components/priest/PriestProfileForm';

export const metadata: Metadata = { title: 'Pandit profile' };

export default async function PriestProfilePage() {
  const { user, profile, priest } = await requireActivePriest('/priest/profile');
  const poojas = await getActivePoojas();

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow="Pandit" title="Your profile" subtitle="This is what devotees see when they browse Pandits near them." />
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span className="badge bg-green-50 text-success ring-1 ring-success/30">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {VERIFICATION_LABEL[priest.verification_status]}
        </span>
        <span className="badge bg-sand text-gold-deep">
          <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden /> {priest.rating_count ? `${Number(priest.rating_avg).toFixed(1)} (${priest.rating_count} reviews)` : 'No reviews yet'}
        </span>
        <span className="badge bg-sand text-gold-deep">{priest.completed_count} poojas completed</span>
      </div>
      <div className="mt-8">
        <PriestProfileForm
          mode="profile"
          userId={user.id}
          priest={priest}
          defaults={{ full_name: profile.full_name ?? '', phone: profile.phone ?? '' }}
          poojas={poojas.map((p) => ({ slug: p.slug, name: p.name }))}
        />
      </div>
    </div>
  );
}
