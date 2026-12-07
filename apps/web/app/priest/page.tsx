import type { Metadata } from 'next';
import type { Lead } from '@yagnika/shared';
import { requireActivePriest } from '@/lib/auth';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';
import { LeadsRadar } from './LeadsRadar';

export const metadata: Metadata = { title: 'Leads radar' };

export default async function PriestHome() {
  const { supabase, priest } = await requireActivePriest('/priest');
  const [{ data: leads, error }, { data: upcoming }] = await Promise.all([
    supabase.rpc('nearby_leads'),
    supabase
      .from('bookings')
      .select('*, poojas(name, slug, deity)')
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
    />
  );
}
