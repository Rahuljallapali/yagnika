import type { Metadata } from 'next';
import { formatDateTimeIST } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { StatusBadge } from '@/components/ui/Feedback';

export const metadata: Metadata = { title: 'Waiting for a Pandit' };

type Row = {
  id: string;
  locality: string | null;
  city: string | null;
  pincode: string | null;
  created_at: string;
  notified_at: string | null;
  poojas: { name: string } | null;
  profiles: { full_name: string | null; email: string | null; phone: string | null } | null;
};

/** Devotees who asked "Notify me" because no Pandit serves their address: where to recruit Pandits. */
export default async function WaitlistPage() {
  const { supabase } = await requireRole(['ADMIN'], '/admin/waitlist');
  const { data, error } = await supabase
    .from('pandit_waitlist')
    .select('id, locality, city, pincode, created_at, notified_at, poojas(name), profiles!pandit_waitlist_user_id_fkey(full_name, email, phone)')
    .order('created_at', { ascending: false })
    .limit(500);
  if (error) throw new Error(`Could not load the list: ${error.message}`);
  const rows = (data ?? []) as unknown as Row[];
  const waiting = rows.filter((r) => !r.notified_at);

  // Where demand is: open requests per city / pincode.
  const byPlace = new Map<string, number>();
  for (const r of waiting) {
    const k = [r.city, r.pincode].filter(Boolean).join(' · ') || 'Unknown place';
    byPlace.set(k, (byPlace.get(k) ?? 0) + 1);
  }
  const places = [...byPlace.entries()].sort((a, b) => b[1] - a[1]);

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Waiting for a Pandit"
        subtitle="Devotees who wanted to book but no Pandit serves their address for that pooja. Each is told automatically once one does. Recruit Pandits where the numbers are highest."
      />

      <section className="mt-6" aria-labelledby="wp-h">
        <h2 id="wp-h" className="text-sm font-bold tracking-widest text-gold-deep uppercase">
          Still waiting, by place
        </h2>
        {places.length ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {places.map(([k, n]) => (
              <li key={k} className="card px-3 py-2 text-sm">
                <span className="font-semibold text-sandalwood">{k}</span> <span className="text-muted">· {n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Nobody is waiting.</p>
        )}
      </section>

      <div className="card mt-6 overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-sand/60 text-xs tracking-wider text-gold-deep uppercase">
            <tr>
              <th className="px-4 py-2.5">Asked</th>
              <th className="px-4 py-2.5">Devotee</th>
              <th className="px-4 py-2.5">Pooja</th>
              <th className="px-4 py-2.5">Place</th>
              <th className="px-4 py-2.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No requests yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2.5 whitespace-nowrap">{formatDateTimeIST(r.created_at)}</td>
                <td className="px-4 py-2.5">
                  {r.profiles?.full_name ?? r.profiles?.email ?? '—'}
                  {r.profiles?.phone && <span className="block text-xs text-muted">{r.profiles.phone}</span>}
                </td>
                <td className="px-4 py-2.5">{r.poojas?.name ?? '—'}</td>
                <td className="px-4 py-2.5">{[r.locality, r.city, r.pincode].filter(Boolean).join(', ') || '—'}</td>
                <td className="px-4 py-2.5">
                  {r.notified_at ? <StatusBadge tone="done">Told {formatDateTimeIST(r.notified_at)}</StatusBadge> : <StatusBadge tone="waiting">Waiting</StatusBadge>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
