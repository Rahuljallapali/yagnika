import { getAdminSecurity, requireRole } from '@/lib/auth';
import { AdminNav } from './AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await requireRole(['ADMIN'], '/admin');
  const [sec, { data: unread }, { count: upiPending }] = await Promise.all([
    getAdminSecurity(),
    supabase.rpc('support_unread_count'),
    supabase.from('payments').select('id', { count: 'exact', head: true }).eq('method', 'UPI_MANUAL').eq('status', 'CREATED'),
  ]);
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <AdminNav secured={sec?.aal === 'aal2'} full={profile.admin_access === 'FULL'} supportUnread={typeof unread === 'number' ? unread : 0} upiPending={upiPending ?? 0} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
