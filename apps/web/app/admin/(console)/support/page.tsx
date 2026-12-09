import type { Metadata } from 'next';
import Link from 'next/link';
import { MessageSquare } from 'lucide-react';
import { formatDateTimeIST, type SupportThread } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { cn } from '@/lib/utils';

export const metadata: Metadata = { title: 'Support inbox' };

type Row = SupportThread & { user: { full_name: string | null; email: string | null; role: string | null } | null };
type SP = { status?: string; q?: string };

const unreadForAdmin = (t: SupportThread) => t.status === 'OPEN' && t.last_message_by === 'USER' && (!t.admin_last_read_at || new Date(t.admin_last_read_at) < new Date(t.last_message_at));

export default async function AdminSupportPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/support');
  const status = sp.status === 'CLOSED' ? 'CLOSED' : 'OPEN';
  const q = (sp.q ?? '').trim().replace(/[%,()]/g, ' ').slice(0, 80);

  let userIds: string[] = [];
  if (q) {
    const { data: people } = await supabase.from('profiles').select('id').or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`).limit(200);
    userIds = ((people ?? []) as { id: string }[]).map((p) => p.id);
  }
  let query = supabase
    .from('support_threads')
    .select('*, user:profiles!support_threads_user_id_fkey(full_name, email, role)')
    .eq('status', status)
    .order('last_message_at', { ascending: false })
    .limit(300);
  if (q) query = query.or([`subject.ilike.%${q}%`, ...(userIds.length ? [`user_id.in.(${userIds.join(',')})`] : [])].join(','));
  const [{ data, error }, { count: openCount }, { count: closedCount }] = await Promise.all([
    query,
    supabase.from('support_threads').select('id', { count: 'exact', head: true }).eq('status', 'OPEN'),
    supabase.from('support_threads').select('id', { count: 'exact', head: true }).eq('status', 'CLOSED'),
  ]);
  if (error) throw new Error(`Could not load support threads: ${error.message}`);
  const rows = ((data ?? []) as unknown as Row[]).sort((a, b) => Number(unreadForAdmin(b)) - Number(unreadForAdmin(a)));

  const bookingIds = rows.map((r) => r.booking_id).filter((x): x is string => !!x);
  const orderIds = rows.map((r) => r.samagri_order_id).filter((x): x is string => !!x);
  const [{ data: bks }, { data: ods }] = await Promise.all([
    bookingIds.length ? supabase.from('bookings').select('id, booking_code').in('id', bookingIds) : Promise.resolve({ data: [] }),
    orderIds.length ? supabase.from('samagri_orders').select('id, order_code').in('id', orderIds) : Promise.resolve({ data: [] }),
  ]);
  const bCode = new Map(((bks ?? []) as { id: string; booking_code: string }[]).map((b) => [b.id, b.booking_code]));
  const oCode = new Map(((ods ?? []) as { id: string; order_code: string }[]).map((o) => [o.id, o.order_code]));
  const tab = (v: 'OPEN' | 'CLOSED', label: string, n: number | null) => (
    <Link
      href={`/admin/support${v === 'CLOSED' ? '?status=CLOSED' : ''}${q ? `${v === 'CLOSED' ? '&' : '?'}q=${encodeURIComponent(q)}` : ''}`}
      className="chip"
      data-active={status === v ? 'true' : undefined}
    >
      {label} {n != null && <span className="ml-1 text-xs opacity-80">{n}</span>}
    </Link>
  );

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Support inbox" subtitle="Conversations from devotees and Pandits. Unread first. Replies here are not phone-masked." />
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          {tab('OPEN', 'Open', openCount)}
          {tab('CLOSED', 'Closed', closedCount)}
        </div>
        <form method="get" className="flex gap-2">
          {status === 'CLOSED' && <input type="hidden" name="status" value="CLOSED" />}
          <label htmlFor="sup-q" className="sr-only">
            Search
          </label>
          <input id="sup-q" name="q" defaultValue={q} className="input w-64" placeholder="Subject, name, email or phone" />
          <button type="submit" className="btn-primary">
            Search
          </button>
        </form>
      </div>

      {rows.length === 0 ? (
        <p className="card mt-4 px-5 py-8 text-center text-sm text-muted">{q ? 'No conversations match.' : status === 'OPEN' ? 'No open conversations — all caught up.' : 'No closed conversations yet.'}</p>
      ) : (
        <ul className="card mt-4 divide-y divide-line overflow-hidden" data-testid="admin-support-list">
          {rows.map((r) => {
            const unread = unreadForAdmin(r);
            return (
              <li key={r.id}>
                <Link href={`/admin/support/${r.id}`} className={cn('flex flex-wrap items-center gap-3 px-4 py-3 hover:bg-sand/40', unread && 'bg-orange-50/60')}>
                  <span className="relative">
                    <MessageSquare className="h-5 w-5 text-saffron" aria-hidden />
                    {unread && <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full bg-vermilion ring-2 ring-white" aria-label="Unread" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cn('block truncate text-sandalwood', unread ? 'font-bold' : 'font-semibold')}>{r.subject}</span>
                    <span className="block text-xs text-muted">
                      {r.user?.full_name ?? r.user?.email ?? 'User'} · {r.user?.role === 'PRIEST' ? 'Pandit' : 'Devotee'} · {r.last_message_by === 'USER' ? 'user wrote' : 'you replied'} {formatDateTimeIST(r.last_message_at)}
                    </span>
                  </span>
                  {r.booking_id && bCode.has(r.booking_id) && <span className="badge bg-sand font-mono text-gold-deep">{bCode.get(r.booking_id)}</span>}
                  {r.samagri_order_id && oCode.has(r.samagri_order_id) && <span className="badge bg-sand font-mono text-gold-deep">{oCode.get(r.samagri_order_id)}</span>}
                  {unread && <span className="badge bg-vermilion text-white">New</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
