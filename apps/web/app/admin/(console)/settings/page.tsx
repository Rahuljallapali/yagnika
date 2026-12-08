import type { Metadata } from 'next';
import type { PlatformSettings } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { SettingsForm } from './SettingsForm';

export const metadata: Metadata = { title: 'Platform settings' };

export default async function SettingsPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/settings');
  const { data, error } = await supabase.from('platform_settings').select('*').eq('id', 1).single();
  if (error || !data) throw new Error(`Could not load settings: ${error?.message ?? 'missing row'}`);
  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Platform settings" subtitle="Changes apply to new bookings and payments immediately. Existing bookings keep their amounts." />
      <SettingsForm initial={data as PlatformSettings} />
    </div>
  );
}
