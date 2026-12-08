import type { Metadata } from 'next';
import { ADMIN_LOGIN, safeNext } from '@/lib/roles';
import { AdminLogin } from './AdminLogin';

export const metadata: Metadata = { title: 'Staff sign-in', robots: { index: false } };

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  let next = safeNext(sp.next, '/admin');
  if (!next.startsWith('/admin') || next.startsWith(ADMIN_LOGIN)) next = '/admin';
  return (
    <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
      <AdminLogin next={next} />
    </div>
  );
}
