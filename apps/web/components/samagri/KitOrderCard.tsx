'use client';

import { useEffect, useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { SAMAGRI_ORDER_STATUS_META_I18N, type SamagriOrder } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { createClient } from '@/lib/supabase/client';
import { OrderItemsTable, OrderStatusBadge, OrderTotals, type OrderWithItems } from '@/components/samagri/OrderParts';

/**
 * The itemised Samagri kit attached to a booking (WITH_PRIEST order). Status follows the booking:
 * delivered when the pooja completes, cancelled with the booking — kept live via realtime.
 */
export function KitOrderCard({ initialOrder, audience }: { initialOrder: OrderWithItems; audience: 'devotee' | 'priest' }) {
  const { locale, t, plural } = useI18n();
  const [order, setOrder] = useState<OrderWithItems>(initialOrder);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`kit-order-${initialOrder.id}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'samagri_orders', filter: `id=eq.${initialOrder.id}` }, (payload) =>
        setOrder((o) => ({ ...o, ...(payload.new as SamagriOrder) })),
      )
      .subscribe();
    return () => void supabase.removeChannel(channel);
  }, [initialOrder.id]);

  const count = order.samagri_order_items.reduce((n, i) => n + i.qty, 0);

  return (
    <section className="card px-5 py-5" aria-labelledby={`kit-${order.id}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id={`kit-${order.id}`} className="flex items-center gap-2 text-base font-bold">
            <PackageCheck className="h-4 w-4 text-saffron" aria-hidden />
            {audience === 'devotee' ? t.orders.kitDevotee : t.orders.kitPriest}
          </h2>
          <p className="text-xs text-muted">
            {order.order_code} · {plural(count, t.common.items)} · {SAMAGRI_ORDER_STATUS_META_I18N[locale][order.status].hint}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>
      <OrderItemsTable items={order.samagri_order_items} className="mt-3" />
      <div className="mt-3 border-t border-line pt-3">
        <OrderTotals order={order} />
        <p className="mt-2 text-xs text-muted">
          {audience === 'devotee' ? t.orders.kitIncludedDevotee : t.orders.kitIncludedPriest}
        </p>
      </div>
    </section>
  );
}
