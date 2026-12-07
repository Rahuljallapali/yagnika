import type { Metadata } from 'next';
import { localized, type Lead } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { requireActivePriest } from '@/lib/auth';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { LeadsRadar } from './LeadsRadar';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.leads };
}

export default async function PriestHome() {
  const { supabase, priest } = await requireActivePriest('/priest');
  const [{ locale }, poojas, { data: leads, error }, { data: upcoming }] = await Promise.all([
    getI18n(),
    getActivePoojas(),
    supabase.rpc('nearby_leads'),
    supabase
      .from('bookings')
      .select('*, poojas(name, slug, deity, translations)')
      .eq('priest_id', priest.id)
      .in('status', ['ACCEPTED', 'PRIEST_EN_ROUTE', 'IN_PROGRESS'])
      .order('scheduled_start', { ascending: true })
      .limit(3),
  ]);
  if (error) throw new Error(`Could not load leads: ${error.message}`);

  return (
    <LeadsRadar
      priest={{
        id: priest.id,
        full_name: priest.full_name,
        is_available: priest.is_available,
        service_radius_km: priest.service_radius_km,
        base_city: priest.base_city,
      }}
      initialLeads={(leads ?? []) as Lead[]}
      upcoming={(upcoming ?? []) as BookingWithPooja[]}
      poojaNames={Object.fromEntries(poojas.map((p) => [p.id, localized(p, 'name', locale)]))}
    />
  );
}
