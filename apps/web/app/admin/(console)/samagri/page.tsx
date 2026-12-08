import type { Metadata } from 'next';
import { SAMAGRI_CATEGORY_ORDER, type Pooja, type SamagriItem } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { SamagriMaster } from './SamagriMaster';
import { ChecklistEditor } from './ChecklistEditor';

export const metadata: Metadata = { title: 'Manage samagri' };

export default async function AdminSamagriPage({ searchParams }: { searchParams: Promise<{ pooja?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/samagri');
  const [{ data: items, error: e1 }, { data: poojas, error: e2 }] = await Promise.all([
    supabase.from('samagri_items').select('*').order('category').order('sort_order').order('name'),
    supabase.from('poojas').select('id, slug, name, is_active').order('sort_order').order('name'),
  ]);
  if (e1 || e2) throw new Error(`Could not load samagri: ${(e1 ?? e2)?.message}`);
  const list = (items ?? []) as SamagriItem[];
  const categories = [...new Set([...SAMAGRI_CATEGORY_ORDER, ...list.map((i) => i.category)])];
  const poojaList = (poojas ?? []) as Pick<Pooja, 'id' | 'slug' | 'name' | 'is_active'>[];
  const selected = poojaList.find((p) => p.id === sp.pooja)?.id ?? poojaList[0]?.id ?? null;

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Samagri" subtitle="The master list of pooja materials and each pooja’s checklist." />
      <ChecklistEditor poojas={poojaList} items={list} initialPoojaId={selected} />
      <SamagriMaster items={list} categories={categories} />
    </div>
  );
}
