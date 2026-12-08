import type { Metadata } from 'next';
import { SAMAGRI_CATEGORY_ORDER, type SamagriItem } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { StockManager, type MovementRow } from './StockManager';
import { MOVEMENT_SELECT } from './movements';

export const metadata: Metadata = { title: 'Stock' };

export default async function AdminStockPage({ searchParams }: { searchParams: Promise<{ filter?: string; item?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/stock');
  const [{ data: items, error }, { data: moves, error: moveErr }] = await Promise.all([
    supabase.from('samagri_items').select('*').order('category').order('sort_order').order('name'),
    supabase.from('samagri_stock_movements').select(MOVEMENT_SELECT).order('created_at', { ascending: false }).limit(60),
  ]);
  if (error) throw new Error(`Could not load items: ${error.message}`);
  if (moveErr) throw new Error(`Could not load stock movements: ${moveErr.message}`);
  const list = (items ?? []) as SamagriItem[];
  const categories = [...new Set([...SAMAGRI_CATEGORY_ORDER, ...list.map((i) => i.category)])].filter((c) => list.some((i) => i.category === c));
  const filter = ['all', 'tracked', 'low', 'out', 'untracked'].includes(sp.filter ?? '') ? (sp.filter as 'all') : 'all';

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Stock"
        subtitle="Track how many packs of each Samagri item are on the shelf. Untracked items are treated as always available (made to order)."
      />
      <StockManager items={list} categories={categories} movements={(moves ?? []) as unknown as MovementRow[]} initialFilter={filter} focusItemId={sp.item ?? null} />
    </div>
  );
}
