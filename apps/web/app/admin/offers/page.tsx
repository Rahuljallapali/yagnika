import type { Metadata } from 'next';
import type { AdminOfferStats, Offer } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { OffersAdmin } from './OffersAdmin';

export const metadata: Metadata = { title: 'Offers & coupons' };

export default async function AdminOffersPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/offers');
  const [{ data: offers, error }, { data: stats, error: statsErr }, { data: poojas }, { data: items }] = await Promise.all([
    supabase.from('offers').select('*').order('created_at', { ascending: false }),
    supabase.rpc('admin_offer_stats'),
    supabase.from('poojas').select('id, name, is_active').order('sort_order').order('name'),
    supabase.from('samagri_items').select('id, name, category, price').gt('price', 0).order('category').order('name'),
  ]);
  if (error) throw new Error(`Could not load offers: ${error.message}`);
  if (statsErr) throw new Error(`Could not load offer usage: ${statsErr.message}`);

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Offers & coupons"
        subtitle="Discount codes and automatic offers for pooja bookings and Samagri orders."
      />
      <OffersAdmin
        offers={(offers ?? []) as Offer[]}
        stats={(stats ?? []) as AdminOfferStats[]}
        poojas={(poojas ?? []) as { id: string; name: string; is_active: boolean }[]}
        items={(items ?? []) as { id: string; name: string; category: string; price: number }[]}
      />
    </div>
  );
}
