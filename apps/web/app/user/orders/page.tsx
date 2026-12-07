import type { Metadata } from 'next';
import Link from 'next/link';
import { ChevronRight, Package } from 'lucide-react';
import { formatINR, localized, PAYMENT_STATUS_LABEL_I18N, type SamagriOrder, type Translations } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { formatDateTimeL } from '@/lib/i18n/format';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { EmptyState } from '@/components/ui/Feedback';
import { OrderStatusBadge } from '@/components/samagri/OrderParts';
import { LiveOrdersRefresher } from '@/components/samagri/LiveOrdersRefresher';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.myOrders };
}

type Row = SamagriOrder & { poojas: { name: string; translations?: Translations | null } | null; samagri_order_items: { qty: number }[] };

export default async function UserOrdersPage() {
  const { supabase, user } = await requireRole(['USER', 'ADMIN'], '/user/orders');
  const { locale, t, fmt, plural } = await getI18n();
  const { data, error } = await supabase
    .from('samagri_orders')
    .select('*, poojas(name, translations), samagri_order_items(qty)')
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
        eyebrow={t.orders.eyebrow}
        title={t.orders.title}
        subtitle={t.orders.subtitle}
      />
      {orders.length === 0 ? (
        <div className="mt-8">
          <EmptyState
            title={t.orders.emptyTitle}
            action={
              <Link href="/poojas" className="btn-primary">
                {t.orders.browse}
              </Link>
            }
          >
            {t.orders.emptyText}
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
                      <span className="font-heading font-bold text-sandalwood group-hover:text-vermilion">{o.poojas ? fmt(t.orders.samagriDot, { name: localized(o.poojas, 'name', locale) }) : t.orders.samagriOrder}</span>
                      <OrderStatusBadge status={o.status} />
                    </div>
                    <p className="mt-0.5 text-sm text-sandalwood-soft">
                      {o.order_code} · {plural(count, t.common.items)} · {formatDateTimeL(o.created_at, locale)}
                    </p>
                    <p className="text-xs text-muted">
                      {formatINR(o.total_amount)} · {o.payment_status === 'PAID' ? t.orders.paid : PAYMENT_STATUS_LABEL_I18N[locale][o.payment_status]}
                      {o.refunded_at ? ` · ${t.orders.refunded}` : ''}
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
