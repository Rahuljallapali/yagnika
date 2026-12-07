import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { homeForRole, safeNext } from '@/lib/roles';
import { RoleChooser } from './RoleChooser';
import { SectionHeading } from '@/components/brand/Ornament';

export const metadata: Metadata = { title: 'Choose your path' };

export default async function RolePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '');
  const { user, profile } = await getSession();
  if (!user) redirect(`/login?next=${encodeURIComponent('/onboarding/role')}`);
  if (profile?.role) redirect(homeForRole(profile.role));

  return (
    <div className="mandala-watermark mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
      <SectionHeading
        as="h1"
        align="center"
        eyebrow="Welcome"
        title="How will you use Yagnika?"
        subtitle="Choose once — your account type decides which tools you see. You can't switch later, so pick the one that fits you."
      />
      <RoleChooser next={next} suggested={next.startsWith('/priest') ? 'PRIEST' : next.startsWith('/user') ? 'USER' : null} />
    </div>
  );
}
