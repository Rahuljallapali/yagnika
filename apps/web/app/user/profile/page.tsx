import type { Metadata } from 'next';
import { DEVOTIONAL_ALERTS_DEFAULT, type Address } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { ProfileForm } from '@/components/profile/ProfileForm';
import { AddressBook } from './AddressBook';
import { DeleteAccount } from '@/components/account/DeleteAccount';
import { BecomePandit } from '@/components/account/BecomePandit';
import { NotificationSettings } from '@/components/notify/NotificationSettings';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.profile };
}

export default async function UserProfilePage() {
  const { supabase, user, profile } = await requireRole(['USER', 'ADMIN'], '/user/profile');
  const { data, error } = await supabase.from('addresses').select('*').eq('user_id', user.id).order('is_default', { ascending: false }).order('created_at', { ascending: false });
  if (error) throw new Error(`Could not load addresses: ${error.message}`);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={(await getI18n()).t.profile.eyebrow} title={(await getI18n()).t.profile.title} />
      <div className="mt-8 space-y-10">
        <ProfileForm userId={user.id} initial={{ full_name: profile.full_name ?? '', phone: profile.phone ?? '' }} email={profile.email ?? user.email ?? null} avatarUrl={profile.avatar_url} />
        <AddressBook userId={user.id} initial={(data ?? []) as Address[]} />
        <NotificationSettings userId={user.id} initial={{ reminder_emails: profile.reminder_emails ?? true, festival_push: profile.festival_push ?? true, devotional_alerts: profile.devotional_alerts ?? DEVOTIONAL_ALERTS_DEFAULT }} showEmails={!!process.env.BREVO_API_KEY} />
        {profile.role === 'USER' && <BecomePandit />}
        {profile.role === 'USER' && <DeleteAccount role="USER" />}
      </div>
    </div>
  );
}
