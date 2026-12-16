import type { Metadata } from 'next';
import { BadgeCheck, Star } from 'lucide-react';
import { DEVOTIONAL_ALERTS_DEFAULT, localized, VERIFICATION_LABEL_I18N, type PriestKyc } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { requireActivePriest } from '@/lib/auth';
import { getActivePoojas } from '@/lib/data';
import { SectionHeading } from '@/components/brand/Ornament';
import { PriestProfileForm } from '@/components/priest/PriestProfileForm';
import { DeleteAccount } from '@/components/account/DeleteAccount';
import { KycForm } from '@/components/priest/KycForm';
import { NotificationSettings } from '@/components/notify/NotificationSettings';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.priestProfile };
}

export default async function PriestProfilePage() {
  const { supabase, user, profile, priest } = await requireActivePriest('/priest/profile');
  const [poojas, { locale, t, fmt }, { data: kycRow }] = await Promise.all([getActivePoojas(), getI18n(), supabase.from('priest_kyc').select('*').eq('priest_id', user.id).maybeSingle()]);
  const F = t.priestForm;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={F.profileEyebrow} title={F.profileTitle} subtitle={F.profileSubtitle} />
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <span className="badge bg-green-50 text-success ring-1 ring-success/30">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {VERIFICATION_LABEL_I18N[locale][priest.verification_status]}
        </span>
        <span className="badge bg-sand text-gold-deep">
          <Star className="h-3.5 w-3.5 fill-gold text-gold" aria-hidden /> {priest.rating_count ? fmt(F.reviewsCount, { rating: Number(priest.rating_avg).toFixed(1), n: priest.rating_count }) : F.noReviews}
        </span>
        <span className="badge bg-sand text-gold-deep">{fmt(F.poojasCompleted, { n: priest.completed_count })}</span>
      </div>
      <div className="mt-8">
        <PriestProfileForm
          mode="profile"
          userId={user.id}
          priest={priest}
          defaults={{ full_name: profile.full_name ?? '', phone: profile.phone ?? '' }}
          avatarUrl={profile.avatar_url}
          poojas={poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }))}
        />
      </div>
      <div id="kyc" className="mt-10 scroll-mt-24">
        <KycForm userId={user.id} initial={(kycRow as PriestKyc | null) ?? null} />
      </div>
      <div className="mt-10">
        <NotificationSettings userId={user.id} initial={{ reminder_emails: profile.reminder_emails ?? true, festival_push: profile.festival_push ?? true, devotional_alerts: profile.devotional_alerts ?? DEVOTIONAL_ALERTS_DEFAULT }} showEmails={!!process.env.BREVO_API_KEY} />
      </div>
      <div className="mt-12">
        <DeleteAccount role="PRIEST" />
      </div>
    </div>
  );
}
