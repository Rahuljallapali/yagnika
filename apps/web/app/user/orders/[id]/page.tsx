import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import type { Translations } from '@yagnika/shared';
import type { OrderWithItems } from '@/components/samagri/OrderParts';
import { ORDER_ITEMS_EMBED } from '@/lib/samagri';
import { OrderTracker } from './OrderTracker';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.order };
}

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], `/user/orders/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { data } = await supabase.from('samagri_orders').select(`*, ${ORDER_ITEMS_EMBED}, poojas(name, slug, translations)`).eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!data) notFound();
  const order = data as OrderWithItems & { poojas: { name: string; slug: string; translations?: Translations | null } | null };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <Link href="/user/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {(await getI18n()).t.orders.back}
      </Link>
      <OrderTracker initialOrder={order} />
    </div>
  );
}
