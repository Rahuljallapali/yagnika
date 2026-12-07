import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Package } from 'lucide-react';
import { formatDateTimeIST, formatINR, PAYMENT_STATUS_LABEL, type SamagriOrder } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { EmptyState } from '@/components/ui/Feedback';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';
import { LiveOrdersRefresher } from '@/components/samagri/LiveOrdersRefresher';

export const metadata: Metadata = { title: 'My Samagri orders' };

type Row = SamagriOrder & { poojas: { name: string } | null; samagri_order_items: { qty: number }[] };

export default async function UserOrdersPage() {
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], '/user/orders');
  const { data, error } = await supabase
    .from('samagri_orders')
    .select('*, poojas(name), samagri_order_items(qty)')
    .eq('user_id', user.id)
    .eq('fulfilment', 'DELIVERY')
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw new Error(`Could not load your orders: ${error.message}`);
  const orders = (data ?? []) as Row[];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <LiveOrdersRefresher filter={`user_id=eq.${user.id}`} />
      <SectionHeading
        as="h1"
        eyebrow="Samagri"
        title="My Samagri orders"
        subtitle="Home-delivery orders. Kits that your Pandit brings appear on the booking itself."
      />
      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title="No Samagri orders yet"
            action={
              <Link href="/poojas" className="btn-primary">
                Browse poojas
              </Link>
            }
          >
            Open any pooja, adjust its Samagri cart, and choose “Buy items only — home delivery”.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-8 space-y-3">
          {orders.map((o) => {
            const count = o.samagri_order_items.reduce((n, i) => n + i.qty, 0);
            return (
              <li key={o.id}>
                <Link href={`/user/orders/${o.id}`} className="card group flex items-center gap-4 p-4 transition hover:border-saffron">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sand text-saffron">
                    <Package className="h-6 w-6" aria-hidden />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-heading font-bold text-sandalwood group-hover:text-vermilion">{o.poojas?.name ? `Samagri · ${o.poojas.name}` : 'Samagri order'}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-sandalwood-soft">
                      {o.order_code} · {count} item{count === 1 ? '' : 's'} · {formatDateTimeIST(o.created_at)}
                    </p>
                    <p className="text-xs text-muted">
                      {formatINR(o.total_amount)} · {o.payment_status === 'PAID' ? 'Paid' : PAYMENT_STATUS_LABEL[o.payment_status]}
                      {o.refunded_at ? ' · Refunded' : ''}
                    </p>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted group-hover:text-saffron" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
