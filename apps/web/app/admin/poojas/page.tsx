import type { Metadata } from 'next';
import type { Pooja, PoojaCategory } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { PoojaAdmin } from './PoojaAdmin';
import { CategoryAdmin } from './CategoryAdmin';

export const metadata: Metadata = { title: 'Manage poojas' };

export default async function AdminPoojasPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/poojas');
  const [{ data: poojas, error: e1 }, { data: categories, error: e2 }] = await Promise.all([
    supabase.from('poojas').select('*').order('sort_order').order('name'),
    supabase.from('pooja_categories').select('*').order('sort_order').order('name'),
  ]);
  if (e1 || e2) throw new Error(`Could not load the catalogue: ${(e1 ?? e2)?.message}`);

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Poojas & categories" subtitle="Inactive poojas are hidden from devotees but remain on existing bookings." />
      <PoojaAdmin poojas={(poojas ?? []) as Pooja[]} categories={(categories ?? []) as PoojaCategory[]} />
      <CategoryAdmin categories={(categories ?? []) as PoojaCategory[]} poojas={(poojas ?? []) as Pooja[]} />
    </div>
  );
}
