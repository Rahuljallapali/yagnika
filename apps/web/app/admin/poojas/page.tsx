import type { Metadata } from 'next';
import type { Pooja, PoojaCategory } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { PoojaAdmin } from './PoojaAdmin';
import { CategoryAdmin } from './CategoryAdmin';

export const metadata: Metadata = { title: 'Manage poojas' };

export default async function AdminPoojasPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/poojas');
  const [{ data: poojas, error: e1 }, { data: categories, error: e2 }, { data: booked, error: e3 }] = await Promise.all([
    supabase.from('poojas').select('*').order('sort_order').order('name'),
    supabase.from('pooja_categories').select('*').order('sort_order').order('name'),
    supabase.from('bookings').select('pooja_id').limit(100000),
  ]);
  if (e1 || e2 || e3) throw new Error(`Could not load the catalogue: ${(e1 ?? e2 ?? e3)?.message}`);
  const bookingCounts: Record<string, number> = {};
  for (const b of (booked ?? []) as { pooja_id: string }[]) bookingCounts[b.pooja_id] = (bookingCounts[b.pooja_id] ?? 0) + 1;

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Poojas & categories" subtitle="Inactive poojas are hidden from devotees but remain on existing bookings." />
      <PoojaAdmin poojas={(poojas ?? []) as Pooja[]} categories={(categories ?? []) as PoojaCategory[]} bookingCounts={bookingCounts} />
      <CategoryAdmin categories={(categories ?? []) as PoojaCategory[]} poojas={(poojas ?? []) as Pooja[]} />
    </div>
  );
}
