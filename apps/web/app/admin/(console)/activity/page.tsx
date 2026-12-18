import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { formatDateTimeIST, type AdminAuditEntry } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { pageParam, Pagination } from '../_ui/Pagination';
import { ACTION_LABEL, auditSummary, entityHref } from './audit';

export const metadata: Metadata = { title: 'Activity log' };

const PAGE_SIZE = 40;
type SP = { entity?: string; action?: string; admin?: string; page?: string };
type Row = AdminAuditEntry & { admin: { id: string; full_name: string | null; email: string | null } | null };

const ENTITIES: { v: string; l: string }[] = [
  { v: 'booking', l: 'Bookings' },
  { v: 'priest', l: 'Pandits & payouts' },
  { v: 'user', l: 'Users' },
  { v: 'support', l: 'Support' },
  { v: 'samagri_item', l: 'Stock' },
  { v: 'review', l: 'Reviews' },
  { v: 'offer', l: 'Offers' },
  { v: 'pooja', l: 'Poojas' },
];
const isUuid = (s: unknown): s is string => typeof s === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/activity');
  const page = pageParam(sp.page);

  let query = supabase
    .from('admin_audit_log')
    .select('*, admin:profiles!admin_audit_log_admin_id_fkey(id, full_name, email)', { count: 'exact' })
    .order('created_at', { ascending: false });
  if (sp.entity && ENTITIES.some((e) => e.v === sp.entity)) query = query.eq('entity', sp.entity);
  if (sp.action && ACTION_LABEL[sp.action]) query = query.eq('action', sp.action);
  if (isUuid(sp.admin)) query = query.eq('admin_id', sp.admin);
  query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const [{ data, error, count }, { data: admins }] = await Promise.all([
    query,
    supabase.from('profiles').select('id, full_name, email').eq('role', 'ADMIN').order('full_name'),
  ]);
  if (error) throw new Error(`Could not load the activity log: ${error.message}`);
  const rows = (data ?? []) as Row[];

  // Names for the entities and Pandits mentioned in the rows (profiles cover users and Pandits).
  const ids = new Set<string>();
  for (const r of rows) {
    if ((r.entity === 'user' || r.entity === 'priest') && isUuid(r.entity_id)) ids.add(r.entity_id);
    for (const k of ['priest_id', 'previous_priest_id', 'requested_priest_id']) if (isUuid(r.details?.[k])) ids.add(r.details[k] as string);
  }
  const bookingIds = rows.filter((r) => r.entity === 'booking' && isUuid(r.entity_id)).map((r) => r.entity_id as string);
  const itemIds = rows.filter((r) => r.entity === 'samagri_item' && isUuid(r.entity_id)).map((r) => r.entity_id as string);
  const [{ data: people }, { data: bookings }, { data: items }] = await Promise.all([
    ids.size ? supabase.from('profiles').select('id, full_name, email').in('id', [...ids]) : Promise.resolve({ data: [] }),
    bookingIds.length ? supabase.from('bookings').select('id, booking_code').in('id', bookingIds) : Promise.resolve({ data: [] }),
    itemIds.length ? supabase.from('samagri_items').select('id, name').in('id', itemIds) : Promise.resolve({ data: [] }),
  ]);
  const names: Record<string, string> = {};
  for (const p of (people ?? []) as { id: string; full_name: string | null; email: string | null }[]) names[p.id] = p.full_name ?? p.email ?? 'Unknown';
  const entityLabel: Record<string, string> = { ...names };
  for (const b of (bookings ?? []) as { id: string; booking_code: string }[]) entityLabel[b.id] = b.booking_code;
  for (const i of (items ?? []) as { id: string; name: string }[]) entityLabel[i.id] = i.name;

  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Activity log" subtitle="Every action taken in the admin console, newest first." />

      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="a-e" className="label">
            Area
          </label>
          <select id="a-e" name="entity" defaultValue={sp.entity ?? ''} className="input">
            <option value="">Everything</option>
            {ENTITIES.map((e) => (
              <option key={e.v} value={e.v}>
                {e.l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="a-a" className="label">
            Action
          </label>
          <select id="a-a" name="action" defaultValue={sp.action ?? ''} className="input">
            <option value="">Any</option>
            {Object.entries(ACTION_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="a-by" className="label">
            Admin
          </label>
          <select id="a-by" name="admin" defaultValue={sp.admin ?? ''} className="input">
            <option value="">Anyone</option>
            {((admins ?? []) as { id: string; full_name: string | null; email: string | null }[]).map((a) => (
              <option key={a.id} value={a.id}>
                {a.full_name ?? a.email}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Apply
          </button>
          <Link href="/admin/activity" className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>

      <div className="card mt-4 overflow-x-auto">
        <table className="w-full min-w-[860px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-3">When</th>
              <th className="px-4 py-3">Admin</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">On</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">
                  Nothing recorded yet.
                </td>
              </tr>
            )}
            {rows.map((r) => {
              const href = entityHref(r.entity, r.entity_id);
              const label = (r.entity_id && entityLabel[r.entity_id]) || r.entity_id?.slice(0, 8) || '—';
              return (
                <tr key={r.id} className="align-top hover:bg-sand/30">
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap">{formatDateTimeIST(r.created_at)}</td>
                  <td className="px-4 py-2.5">{r.action === 'user.self_delete' ? <span className="text-muted">The user</span> : r.action === 'priest.payout_account_changed' ? <span className="text-muted">The Pandit</span> : !r.admin_id ? <span className="text-muted">Yagnika (automatic)</span> :(r.admin?.full_name ?? r.admin?.email ?? <span className="text-muted">Deleted account</span>)}</td>
                  <td className="px-4 py-2.5 font-semibold text-sandalwood">{ACTION_LABEL[r.action] ?? r.action}</td>
                  <td className="px-4 py-2.5">
                    <span className="block text-[11px] tracking-wide text-muted uppercase">{ENTITIES.find((e) => e.v === r.entity)?.l ?? r.entity}</span>
                    {href ? (
                      <Link href={href} className="inline-flex items-center gap-1 font-medium text-saffron hover:underline">
                        {label} <ExternalLink className="h-3 w-3" aria-hidden />
                      </Link>
                    ) : (
                      label
                    )}
                  </td>
                  <td className="max-w-md px-4 py-2.5 text-sandalwood-soft">{auditSummary(r, names)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination basePath="/admin/activity" params={sp} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </div>
  );
}
