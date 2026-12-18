import type { Metadata } from 'next';
import Link from 'next/link';
import type { Profile } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { pageParam, Pagination, searchTerm } from '../_ui/Pagination';
import { UsersTable, type AdminUserRow } from './UsersTable';

export const metadata: Metadata = { title: 'Users' };

const PAGE_SIZE = 30;
type SP = { q?: string; role?: string; blocked?: string; id?: string; page?: string };

function tally(rows: { k: string }[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const r of rows) m.set(r.k, (m.get(r.k) ?? 0) + 1);
  return m;
}

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase, user, profile } = await requireRole(['ADMIN'], '/admin/users');
  const page = pageParam(sp.page);
  const q = searchTerm(sp.q);

  let query = supabase.from('profiles').select('*', { count: 'exact' }).order('created_at', { ascending: false });
  if (sp.id && /^[0-9a-f-]{36}$/i.test(sp.id)) query = query.eq('id', sp.id);
  if (sp.role === 'NONE') query = query.is('role', null);
  else if (sp.role === 'USER' || sp.role === 'PRIEST' || sp.role === 'ADMIN') query = query.eq('role', sp.role);
  if (sp.blocked === 'yes') query = query.eq('is_blocked', true).is('deleted_at', null);
  if (sp.blocked === 'no') query = query.eq('is_blocked', false);
  if (sp.blocked === 'deleted') query = query.not('deleted_at', 'is', null);
  if (q) query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
  query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(`Could not load users: ${error.message}`);
  const profiles = (data ?? []) as Profile[];
  const ids = profiles.map((p) => p.id);

  const [{ data: bookings }, { data: orders }, { data: jobs }] = ids.length
    ? await Promise.all([
        supabase.from('bookings').select('user_id').in('user_id', ids).limit(10000),
        supabase.from('samagri_orders').select('user_id').in('user_id', ids).eq('fulfilment', 'DELIVERY').limit(10000),
        supabase.from('bookings').select('priest_id').in('priest_id', ids).limit(10000),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }];
  const bookingCount = tally(((bookings ?? []) as { user_id: string }[]).map((r) => ({ k: r.user_id })));
  const orderCount = tally(((orders ?? []) as { user_id: string }[]).map((r) => ({ k: r.user_id })));
  const jobCount = tally(((jobs ?? []) as { priest_id: string }[]).map((r) => ({ k: r.priest_id })));

  const rows: AdminUserRow[] = profiles.map((p) => ({
    ...p,
    bookings: bookingCount.get(p.id) ?? 0,
    orders: orderCount.get(p.id) ?? 0,
    jobs: jobCount.get(p.id) ?? 0,
  }));

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Users" subtitle="Everyone with a Yagnika account. Block abusive accounts and manage who has admin access." />

      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <div>
          <label htmlFor="u-q" className="label">
            Search
          </label>
          <input id="u-q" name="q" defaultValue={sp.q ?? ''} className="input" placeholder="Name, email or mobile" />
        </div>
        <div>
          <label htmlFor="u-role" className="label">
            Role
          </label>
          <select id="u-role" name="role" defaultValue={sp.role ?? ''} className="input">
            <option value="">All</option>
            <option value="USER">Devotees</option>
            <option value="PRIEST">Pandits</option>
            <option value="ADMIN">Admins</option>
            <option value="NONE">Not set up yet</option>
          </select>
        </div>
        <div>
          <label htmlFor="u-blocked" className="label">
            Status
          </label>
          <select id="u-blocked" name="blocked" defaultValue={sp.blocked ?? ''} className="input">
            <option value="">Any</option>
            <option value="yes">Blocked</option>
            <option value="no">Active</option>
            <option value="deleted">Deleted by user</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Apply
          </button>
          <Link href="/admin/users" className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>

      <UsersTable users={rows} meId={user.id} canManage={profile.admin_access === 'FULL'} />
      <Pagination basePath="/admin/users" params={sp} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </div>
  );
}
