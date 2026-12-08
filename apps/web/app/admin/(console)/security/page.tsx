import type { Metadata } from 'next';
import { SectionHeading } from '@/components/brand/Ornament';
import { getAdminSecurity, requireRole } from '@/lib/auth';
import { SecurityPanel } from './SecurityPanel';

export const metadata: Metadata = { title: 'Security' };

export default async function AdminSecurityPage() {
  const { user } = await requireRole(['ADMIN'], '/admin/security');
  const sec = await getAdminSecurity();
  return (
    <div>
      <SectionHeading as="h1" eyebrow="Admin" title="Security" subtitle="Your staff sign-in: authenticator devices, password and sessions." />
      <SecurityPanel
        email={user.email ?? ''}
        aal={sec?.aal ?? 'aal1'}
        mfaRequired={sec?.mfa_required ?? true}
        hasPassword={sec?.has_password ?? false}
      />
    </div>
  );
}
