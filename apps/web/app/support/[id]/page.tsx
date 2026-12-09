import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, ExternalLink } from 'lucide-react';
import type { SupportThread } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import { SupportThreadView } from '@/components/support/SupportThreadView';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.support.title };
}

export default async function SupportThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase, user } = await requireRole(['USER', 'PRIEST'], `/support/${id}`);
  const { t, fmt } = await getI18n();
  const { data } = await supabase.from('support_threads').select('*').eq('id', id).eq('user_id', user.id).maybeSingle();
  if (!data) notFound();
  const thread = data as SupportThread;
  const [{ data: b }, { data: o }] = await Promise.all([
    thread.booking_id ? supabase.from('bookings').select('id, booking_code, user_id').eq('id', thread.booking_id).maybeSingle() : Promise.resolve({ data: null }),
    thread.samagri_order_id ? supabase.from('samagri_orders').select('id, order_code').eq('id', thread.samagri_order_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const booking = b as { id: string; booking_code: string; user_id: string } | null;
  const order = o as { id: string; order_code: string } | null;
  const S = t.support;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link href="/support" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {S.back}
      </Link>
      {(booking || order) && (
        <p className="mt-3 flex flex-wrap gap-2 text-sm">
          {booking && (
            <Link href={booking.user_id === user.id ? `/user/bookings/${booking.id}` : `/priest/jobs/${booking.id}`} className="badge bg-sand text-gold-deep hover:text-saffron">
              {fmt(S.linkedBooking, { code: booking.booking_code })} <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          )}
          {order && (
            <Link href={`/user/orders/${order.id}`} className="badge bg-sand text-gold-deep hover:text-saffron">
              {fmt(S.linkedOrder, { code: order.order_code })} <ExternalLink className="h-3 w-3" aria-hidden />
            </Link>
          )}
        </p>
      )}
      <div className="mt-4">
        <SupportThreadView thread={thread} />
      </div>
      <p className="mt-3 text-xs text-muted">{S.replyTime}</p>
    </div>
  );
}
