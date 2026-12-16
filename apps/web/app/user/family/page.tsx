import type { Metadata } from 'next';
import type { FamilyDate } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { FamilyDates } from '@/components/family/FamilyDates';
import { PushPrompt } from '@/components/notify/PushPrompt';
import { Alert } from '@/components/ui/Feedback';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.family, robots: { index: false } };
}

export default async function FamilyDatesPage() {
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], '/user/family');
  const { t } = await getI18n();
  const { data, error } = await supabase.from('family_dates').select('*').eq('user_id', user.id).order('created_at');
  // Until the family_dates migration has run, the table is missing (42P01 / PGRST205).
  const notReady = !!error && (error.code === '42P01' || error.code === 'PGRST205');
  if (error && !notReady) throw new Error(`Could not load family dates: ${error.message}`);

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.family.eyebrow} title={t.family.title} subtitle={t.family.subtitle} />
      <div className="mt-6 empty:hidden">
        <PushPrompt />
      </div>
      <div className="mt-8">
        {notReady ? <Alert tone="info">{t.family.notReady}</Alert> : <FamilyDates initial={(data ?? []) as FamilyDate[]} />}
      </div>
    </div>
  );
}
