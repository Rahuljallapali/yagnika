'use client';

import { Check, X } from 'lucide-react';
import {
  formatINR,
  formatTimeIST,
  localized,
  SAMAGRI_ORDER_FLOW,
  SAMAGRI_ORDER_STATUS_META_I18N,
  type SamagriOrder,
  type SamagriOrderItem,
  type SamagriOrderStatus,
} from '@yagnika/shared';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { formatDateTimeL } from '@/lib/i18n/format';
import type { Translations } from '@yagnika/shared';
import { Diya } from '@/components/brand/Diya';
import { StatusBadge } from '@/components/ui/Feedback';
import { SamagriImage } from '@/components/media/SamagriImage';

/** Order line with the catalog item (for its name in the active language and its picture). */
export type OrderItemRow = SamagriOrderItem & {
  samagri_items?: {
    name: string;
    pack_label: string;
    translations?: Translations | null;
    slug?: string;
    category?: string;
    image_url?: string | null;
  } | null;
};
export type OrderWithItems = SamagriOrder & { samagri_order_items: OrderItemRow[] };


export function orderTone(s: SamagriOrderStatus): 'waiting' | 'active' | 'live' | 'done' | 'cancelled' {
  if (s === 'PENDING_PAYMENT') return 'waiting';
  if (s === 'OUT_FOR_DELIVERY') return 'live';
  if (s === 'DELIVERED') return 'done';
  if (s === 'CANCELLED') return 'cancelled';
  return 'active';
}

export function OrderStatusBadge({ status }: { status: SamagriOrderStatus }) {
  const { locale } = useI18n();
  return <StatusBadge tone={orderTone(status)}>{SAMAGRI_ORDER_STATUS_META_I18N[locale][status].label}</StatusBadge>;
}

function stamp(o: SamagriOrder, s: SamagriOrderStatus): string | null {
  const t = { PENDING_PAYMENT: o.created_at, PLACED: o.paid_at ?? (o.fulfilment === 'WITH_PRIEST' ? o.created_at : null), PACKED: o.packed_at, OUT_FOR_DELIVERY: o.shipped_at, DELIVERED: o.delivered_at, CANCELLED: o.cancelled_at }[s];
  return t ? formatTimeIST(t) : null;
}

/** Order lifecycle stepper over SAMAGRI_ORDER_FLOW with a lit diya on the live stage. */
export function OrderStatusStepper({ order }: { order: SamagriOrder }) {
  const { locale, t, fmt } = useI18n();
  const o = t.orders;
  const SHORT: Record<SamagriOrderStatus, string> = {
    PENDING_PAYMENT: o.stepPayment,
    PLACED: o.stepPlaced,
    PACKED: o.stepPacked,
    OUT_FOR_DELIVERY: o.stepOnTheWay,
    DELIVERED: o.stepDelivered,
    CANCELLED: t.stepper.cancelled,
  };
  const meta = SAMAGRI_ORDER_STATUS_META_I18N[locale][order.status];
  const cancelled = order.status === 'CANCELLED';
  const current = SAMAGRI_ORDER_FLOW.indexOf(order.status); // -1 while awaiting payment
  const done = order.status === 'DELIVERED';
  return (
    <div>
      <div className="flex items-center gap-3">
        {cancelled ? (
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-stone-200 text-muted">
            <X className="h-5 w-5" aria-hidden />
          </span>
        ) : (
          <Diya size={40} lit={!done} label={done ? undefined : t.common.live} />
        )}
        <div>
          <p className="font-heading text-lg font-bold text-sandalwood" aria-live="polite">
            {meta.label}
          </p>
          <p className="text-sm text-sandalwood-soft">{meta.hint}</p>
        </div>
      </div>
      {!cancelled && (
        <ol className="mt-6 grid grid-cols-4 gap-1" aria-label={o.progress}>
          {SAMAGRI_ORDER_FLOW.map((s, i) => {
            const isDone = i < current || done;
            const active = i === current && !done;
            const t = i <= current ? stamp(order, s) : null;
            return (
              <li key={s} className="relative flex flex-col items-center text-center" aria-current={active ? 'step' : undefined}>
                {i > 0 && <span aria-hidden className={cn('absolute top-4 right-1/2 h-0.5 w-full -translate-y-1/2', i <= current ? 'bg-linear-to-r from-gold to-saffron' : 'bg-line')} />}
                <span
                  className={cn(
                    'relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-bold',
                    isDone && 'border-success bg-success text-white',
                    active && 'diya-glow border-saffron bg-saffron text-white',
                    !isDone && !active && 'border-line bg-white text-muted',
                  )}
                >
                  {isDone ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                </span>
                <span className={cn('mt-2 text-[11px] leading-tight font-semibold sm:text-xs', active ? 'text-saffron-dark' : isDone ? 'text-sandalwood' : 'text-muted')}>{SHORT[s]}</span>
                {t && <span className="text-[10px] text-muted">{t}</span>}
              </li>
            );
          })}
        </ol>
      )}
      {cancelled && (
        <p className="mt-3 rounded-xl bg-stone-100 px-3 py-2 text-sm text-muted">
          {order.cancelled_at ? fmt(o.cancelledOn, { date: formatDateTimeL(order.cancelled_at, locale) }) : t.stepper.cancelled}
          {order.cancel_reason ? ` · ${order.cancel_reason}` : ''}
        </p>
      )}
    </div>
  );
}

export function OrderItemsTable({ items, className }: { items: OrderItemRow[]; className?: string }) {
  const { locale, t, fmt } = useI18n();
  const nameOf = (i: OrderItemRow) => (i.samagri_items ? localized(i.samagri_items, 'name', locale) : i.item_name);
  const packOf = (i: OrderItemRow) => (i.samagri_items && i.samagri_items.pack_label === i.pack_label ? localized(i.samagri_items, 'pack_label', locale) : i.pack_label);
  const sorted = [...items].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
  return (
    <table className={cn('w-full text-left text-sm', className)}>
      <thead className="text-xs tracking-wider text-gold-deep uppercase">
        <tr>
          <th className="py-2 pr-2 font-semibold">{t.orders.itemCol}</th>
          <th className="py-2 pr-2 text-right font-semibold">{t.orders.qtyCol}</th>
          <th className="py-2 text-right font-semibold">{t.orders.amountCol}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-dashed divide-line">
        {sorted.map((i) => (
          <tr key={i.samagri_item_id}>
            <td className="py-2 pr-2">
              <span className="flex items-center gap-2.5">
                {i.samagri_items?.slug && (
                  <SamagriImage item={{ slug: i.samagri_items.slug, category: i.samagri_items.category ?? '', image_url: i.samagri_items.image_url }} alt="" size={36} className="!rounded-lg" />
                )}
                <span className="min-w-0">
                  <span className="font-medium text-ink">{nameOf(i)}</span>
                  <span className="block text-xs text-muted">
                    {packOf(i)} · {fmt(t.samagri.each, { price: formatINR(i.unit_price) })}
                  </span>
                </span>
              </span>
            </td>
            <td className="py-2 pr-2 text-right">× {i.qty}</td>
            <td className="py-2 text-right font-semibold">{formatINR(i.line_total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function OrderTotals({ order }: { order: SamagriOrder }) {
  const { t } = useI18n();
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between">
        <dt className="text-sandalwood-soft">{t.orders.itemsRow}</dt>
        <dd className="font-semibold">{formatINR(order.items_subtotal)}</dd>
      </div>
      {order.fulfilment === 'DELIVERY' && (
        <div className="flex justify-between">
          <dt className="text-sandalwood-soft">{t.orders.delivery}</dt>
          <dd className="font-semibold">{order.delivery_fee > 0 ? formatINR(order.delivery_fee) : <span className="text-success">{t.common.free}</span>}</dd>
        </div>
      )}
      {order.discount_amount > 0 && (
        <div className="flex justify-between text-success">
          <dt>{t.orders.discount}{order.coupon_code ? ` (${order.coupon_code})` : ''}</dt>
          <dd className="font-semibold">−{formatINR(order.discount_amount)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-dashed border-line pt-1.5 font-bold">
        <dt className="text-sandalwood">{t.common.total}</dt>
        <dd className="text-vermilion">{formatINR(order.total_amount)}</dd>
      </div>
    </dl>
  );
}
