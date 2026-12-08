import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getAdminSecurity, getSession } from '@/lib/auth';
import { ADMIN_LOGIN, ADMIN_SETUP, homeForRole, safeNext } from '@/lib/roles';
import { SetupFlow } from './SetupFlow';

export const metadata: Metadata = { title: 'Set up staff sign-in', robots: { index: false } };

/** First-time setup for an admin: authenticator app → password → backup device. */
export default async function AdminSetupPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  let next = safeNext(sp.next, '/admin');
  if (!next.startsWith('/admin') || next.startsWith(ADMIN_LOGIN) || next.startsWith(ADMIN_SETUP)) next = '/admin';
  const self = `${ADMIN_SETUP}?next=${encodeURIComponent(next)}`;

  const { user, profile } = await getSession();
  if (!user) redirect(`${ADMIN_LOGIN}?next=${encodeURIComponent(self)}`);
  if (profile?.role !== 'ADMIN') redirect(homeForRole(profile?.role ?? null));
  const sec = await getAdminSecurity();
  if (!sec) redirect(`${ADMIN_LOGIN}?next=${encodeURIComponent(self)}`);
  // Someone who already has an authenticator proves it first (adding devices needs that step).
  if (sec.verified_factors > 0 && sec.aal !== 'aal2') redirect(`${ADMIN_LOGIN}?next=${encodeURIComponent(self)}`);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <SetupFlow email={user.email ?? ''} hasPassword={sec.has_password} hasFactor={sec.verified_factors > 0} next={next} />
    </div>
  );
}
