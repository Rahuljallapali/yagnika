import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ChevronLeft, ExternalLink, Mail, Phone } from 'lucide-react';
import { BOOKING_STATUS_META, formatDateTimeIST, type SupportThread } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { formatPhone } from '@/lib/utils';
import { SupportThreadView } from '@/components/support/SupportThreadView';

export const metadata: Metadata = { title: 'Support conversation' };

type Profile = { id: string; full_name: string | null; email: string | null; phone: string | null; role: string | null; created_at: string; is_blocked: boolean; deleted_at: string | null };

export default async function AdminSupportThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await requireRole(['ADMIN'], `/admin/support/${id}`);
  const { data } = await supabase.from('support_threads').select('*').eq('id', id).maybeSingle();
  if (!data) notFound();
  const thread = data as SupportThread;
  const [{ data: prof }, { data: recent }, { data: linkedB }, { data: linkedO }] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, role, created_at, is_blocked, deleted_at').eq('id', thread.user_id).maybeSingle(),
    supabase
      .from('bookings')
      .select('id, booking_code, status, scheduled_start, user_id, poojas(name)')
      .or(`user_id.eq.${thread.user_id},priest_id.eq.${thread.user_id}`)
      .order('scheduled_start', { ascending: false })
      .limit(6),
    thread.booking_id ? supabase.from('bookings').select('id, booking_code').eq('id', thread.booking_id).maybeSingle() : Promise.resolve({ data: null }),
    thread.samagri_order_id ? supabase.from('samagri_orders').select('id, order_code').eq('id', thread.samagri_order_id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  const user = prof as Profile | null;
  const bookings = (recent ?? []) as unknown as { id: string; booking_code: string; status: keyof typeof BOOKING_STATUS_META; scheduled_start: string; user_id: string; poojas: { name: string } | null }[];
  const lb = linkedB as { id: string; booking_code: string } | null;
  const lo = linkedO as { id: string; order_code: string } | null;
  const name = user?.full_name ?? user?.email ?? 'User';

  return (
    <div>
      <Link href="/admin/support" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> Support inbox
      </Link>
      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-3">
          {(lb || lo) && (
            <p className="flex flex-wrap gap-2 text-sm">
              {lb && (
                <Link href={`/admin/bookings/${lb.id}`} className="badge bg-sand font-mono text-gold-deep hover:text-saffron">
                  Booking {lb.booking_code} <ExternalLink className="h-3 w-3" aria-hidden />
                </Link>
              )}
              {lo && (
                <Link href={`/admin/orders?q=${encodeURIComponent(lo.order_code)}`} className="badge bg-sand font-mono text-gold-deep hover:text-saffron">
                  Order {lo.order_code} <ExternalLink className="h-3 w-3" aria-hidden />
                </Link>
              )}
            </p>
          )}
          <SupportThreadView thread={thread} asAdmin userName={name} />
          <p className="text-xs text-muted">Started {formatDateTimeIST(thread.created_at)}{thread.closed_at ? ` · closed ${formatDateTimeIST(thread.closed_at)}` : ''}</p>
        </div>
        <aside className="space-y-4">
          <section className="card px-5 py-5 text-sm" aria-labelledby="su-h">
            <h2 id="su-h" className="text-base font-bold">
              {name}
            </h2>
            <p className="text-xs text-muted">
              {user?.role === 'PRIEST' ? 'Pandit' : user?.role === 'ADMIN' ? 'Admin' : 'Devotee'} · joined {user ? formatDateTimeIST(user.created_at) : '—'}
              {user?.deleted_at ? ' · deleted account' : user?.is_blocked ? ' · blocked' : ''}
            </p>
            {user?.email && (
              <a href={`mailto:${user.email}`} className="mt-2 flex items-center gap-1.5 text-saffron hover:underline">
                <Mail className="h-3.5 w-3.5" aria-hidden /> {user.email}
              </a>
            )}
            {user?.phone && (
              <a href={`tel:+91${user.phone}`} className="mt-1 flex items-center gap-1.5 text-saffron hover:underline">
                <Phone className="h-3.5 w-3.5" aria-hidden /> +91 {formatPhone(user.phone)}
              </a>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link href={`/admin/users?id=${thread.user_id}`} className="btn-outline btn-sm">
                User record
              </Link>
              {user?.role === 'PRIEST' && (
                <Link href={`/admin/pandits/${thread.user_id}`} className="btn-outline btn-sm">
                  Pandit record
                </Link>
              )}
            </div>
          </section>
          <section className="card px-5 py-5 text-sm" aria-labelledby="sb-h">
            <h2 id="sb-h" className="text-base font-bold">
              Recent bookings
            </h2>
            {bookings.length === 0 ? (
              <p className="mt-2 text-muted">None.</p>
            ) : (
              <ul className="mt-2 divide-y divide-dashed divide-line">
                {bookings.map((b) => (
                  <li key={b.id} className="py-1.5">
                    <Link href={`/admin/bookings/${b.id}`} className="font-semibold text-sandalwood hover:text-saffron">
                      {b.poojas?.name ?? 'Pooja'}
                    </Link>
                    <span className="block text-xs text-muted">
                      {b.booking_code} · {BOOKING_STATUS_META[b.status]?.label ?? b.status} · {formatDateTimeIST(b.scheduled_start)}
                      {b.user_id !== thread.user_id ? ' · as Pandit' : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
