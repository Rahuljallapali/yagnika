import { getAdminSecurity, requireRole } from '@/lib/auth';
import { AdminNav } from './AdminNav';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireRole(['ADMIN'], '/admin');
  const sec = await getAdminSecurity();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <AdminNav secured={sec?.aal === 'aal2'} />
        <div className="min-w-0">{children}</div>
      </div>
    </div>
  );
}
