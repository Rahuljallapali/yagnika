import type { Metadata } from 'next';
import { localized, type Lead } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { POOJA_REF_EMBED } from '@/lib/samagri';
import { requireActivePriest } from '@/lib/auth';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { LeadsRadar } from './LeadsRadar';
import { PushPrompt } from '@/components/notify/PushPrompt';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.leads };
}

export default async function PriestHome() {
  const { supabase, priest, profile } = await requireActivePriest('/priest');
  const [{ locale }, poojas, { data: leads, error }, { data: upcoming }] = await Promise.all([
    getI18n(),
    getActivePoojas(),
    supabase.rpc('nearby_leads'),
    supabase
      .from('bookings')
      .select(`*, ${POOJA_REF_EMBED}`)
      .eq('priest_id', priest.id)
      .in('status', ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'])
      .order('scheduled_start', { ascending: true })
      .limit(3),
  ]);
  if (error) throw new Error(`Could not load leads: ${error.message}`);

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 empty:hidden">
        <PushPrompt priest />
      </div>
      <LeadsRadar
      priest={{
        id: priest.id,
        full_name: priest.full_name,
        avatar_url: profile.avatar_url,
        is_available: priest.is_available,
        service_radius_km: priest.service_radius_km,
        base_city: priest.base_city,
      }}
      initialLeads={(leads ?? []) as Lead[]}
      upcoming={(upcoming ?? []) as BookingWithPooja[]}
      poojaNames={Object.fromEntries(poojas.map((p) => [p.id, localized(p, 'name', locale)]))}
      poojaImages={Object.fromEntries(poojas.map((p) => [p.id, p.image_url]))}
      poojaMaxMinutes={Object.fromEntries(poojas.map((p) => [p.id, p.duration_max_minutes]))}
      poojaTeam={Object.fromEntries(poojas.map((p) => [p.id, p.pandits_needed ?? 1]))}
      />
    </>
  );
}
