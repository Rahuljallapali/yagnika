'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ArrowRight, MapPin, Navigation, XCircle } from 'lucide-react';
import { formatDateTimeIST, formatINR, friendlyError, mapsLink, type SamagriOrder, type SamagriOrderStatus } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { Modal } from '@/components/ui/Modal';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { RefundPanel } from '../_ui/RefundPanel';
import { OrderItemsTable, OrderStatusBadge, OrderStatusStepper, OrderTotals, type OrderWithItems } from '@/components/samagri/OrderParts';

export type AdminOrder = OrderWithItems & {
  poojas: { name: string } | null;
  profiles: { full_name: string | null; email: string | null; phone: string | null } | null;
};

const NEXT: Partial<Record<SamagriOrderStatus, { to: SamagriOrderStatus; label: string }>> = {
  PLACED: { to: 'PACKED', label: 'Mark packed' },
  PACKED: { to: 'OUT_FOR_DELIVERY', label: 'Out for delivery' },
  OUT_FOR_DELIVERY: { to: 'DELIVERED', label: 'Mark delivered' },
};
const CANCELLABLE: SamagriOrderStatus[] = ['PENDING_PAYMENT', 'PLACED', 'PACKED'];

export function AdminOrdersTable({ orders }: { orders: AdminOrder[] }) {
  const router = useRouter();
  // Snapshot of the order being managed: it stays open even if a status change moves it out of the current filter.
  const [opened, setOpened] = useState<AdminOrder | null>(null);
  // Optimistic copy of the order after an action, until the refreshed server list arrives.
  const [patched, setPatched] = useState<SamagriOrder | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const base = opened ? (orders.find((o) => o.id === opened.id) ?? opened) : null;
  const selected: AdminOrder | null = base ? { ...base, ...(patched && patched.id === base.id && patched.updated_at > base.updated_at ? patched : {}) } : null;

  async function setStatus(to: SamagriOrderStatus) {
    if (!selected) return;
    if (to === 'CANCELLED' && !window.confirm(`Cancel ${selected.order_code}?${selected.payment_status === 'PAID' ? ' It is paid — it will appear under refunds due.' : ''}`)) return;
    setBusy(to);
    setError(null);
    const { data, error: err } = await createClient().rpc('admin_update_samagri_order_status', { p_order_id: selected.id, p_status: to });
    setBusy(null);
    if (err) return setError(friendlyError(err));
    setPatched(data as SamagriOrder);
    router.refresh();
  }

  if (orders.length === 0) {
    return (
      <div className="mt-6">
        <EmptyState title="No orders here">Orders matching this filter will appear here as devotees place them.</EmptyState>
      </div>
    );
  }

  const next = selected ? NEXT[selected.status] : undefined;

  return (
    <>
      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Devotee</th>
              <th className="px-4 py-3">Deliver to</th>
              <th className="px-4 py-3">Placed</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-sand/30">
                <td className="px-4 py-2.5">
                  <span className="font-semibold text-sandalwood">{o.poojas?.name ?? 'Samagri'}</span>
                  <span className="block font-mono text-xs text-muted">
                    {o.order_code} · {o.samagri_order_items.reduce((n, i) => n + i.qty, 0)} items
                  </span>
                </td>
                <td className="px-4 py-2.5">
                  {o.contact_name ?? o.profiles?.full_name ?? '—'}
                  <span className="block text-xs text-muted">{o.contact_phone ?? o.profiles?.email ?? ''}</span>
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {o.locality}, {o.city} {o.pincode}
                </td>
                <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTimeIST(o.paid_at ?? o.created_at)}</td>
                <td className="px-4 py-2.5 text-right font-semibold">
                  {formatINR(o.total_amount)}
                  {o.discount_amount > 0 && (
                    <span className="block text-[11px] font-normal text-success">
                      −{formatINR(o.discount_amount)} {o.coupon_code ?? 'offer'}
                    </span>
                  )}
                  <span className="block text-[11px] font-normal text-muted">{o.payment_status === 'PAID' ? 'Paid' : 'Unpaid'}</span>
                </td>
                <td className="px-4 py-2.5">
                  <OrderStatusBadge status={o.status} />
                </td>
                <td className="px-4 py-2.5 text-right">
                  <button
                    type="button"
                    className="btn-outline btn-sm"
                    onClick={() => {
                      setOpened(o);
                      setPatched(null);
                      setError(null);
                    }}
                  >
                    Manage
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal
        open={!!selected}
        onClose={() => setOpened(null)}
        title={selected ? `Order ${selected.order_code}` : 'Order'}
        size="xl"
        footer={
          selected && (
            <>
              {CANCELLABLE.includes(selected.status) && (
                <button type="button" className="btn-danger" onClick={() => setStatus('CANCELLED')} disabled={busy !== null}>
                  {busy === 'CANCELLED' ? <Spinner /> : <XCircle className="h-4 w-4" aria-hidden />} Cancel order
                </button>
              )}
              {next && (
                <button type="button" className="btn-primary" onClick={() => setStatus(next.to)} disabled={busy !== null}>
                  {busy === next.to ? <Spinner /> : <ArrowRight className="h-4 w-4" aria-hidden />} {next.label}
                </button>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
            <div className="space-y-5">
              <OrderStatusStepper order={selected} />
              {selected.status === 'PENDING_PAYMENT' && <Alert tone="warning">Awaiting the devotee’s payment — it cannot be packed until paid.</Alert>}
              {error && <Alert tone="error">{error}</Alert>}
              <OrderItemsTable items={selected.samagri_order_items} />
              {selected.payment_status === 'PAID' && (
                <RefundPanel
                  key={`${selected.id}-${selected.status}`}
                  kind="ORDER"
                  id={selected.id}
                  label={selected.order_code}
                  manualRpc="admin_mark_samagri_refunded"
                  allowItemRefund={selected.status !== 'CANCELLED'}
                />
              )}
            </div>
            <div className="space-y-4 text-sm">
              <div className="rounded-xl bg-sand/50 p-4">
                <OrderTotals order={selected} />
                <p className="mt-2 text-xs text-muted">
                  {selected.payment_status === 'PAID' ? `Paid ${selected.paid_at ? formatDateTimeIST(selected.paid_at) : ''}` : 'Not paid'}
                  {selected.refunded_at ? ` · refunded ${formatDateTimeIST(selected.refunded_at)}` : ''}
                </p>
              </div>
              <div className="rounded-xl border border-line p-4">
                <p className="flex items-center gap-1.5 font-bold text-sandalwood">
                  <MapPin className="h-4 w-4 text-saffron" aria-hidden /> Delivery
                </p>
                <p className="mt-1 font-semibold">{selected.contact_name}</p>
                <p className="text-sandalwood-soft">{selected.contact_phone}</p>
                <p className="mt-1">
                  {selected.address_line}, {selected.locality}, {selected.city} – {selected.pincode}
                </p>
                {selected.notes && <p className="mt-2 text-xs text-muted">Notes: {selected.notes}</p>}
                {selected.lat != null && selected.lng != null && (
                  <a href={mapsLink(selected.lat, selected.lng)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm mt-3">
                    <Navigation className="h-4 w-4" aria-hidden /> Directions
                  </a>
                )}
              </div>
              <p className="text-xs text-muted">
                Ordered by {selected.profiles?.full_name ?? 'devotee'}
                {selected.profiles?.email ? ` (${selected.profiles.email})` : ''} on {formatDateTimeIST(selected.created_at)}
              </p>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
