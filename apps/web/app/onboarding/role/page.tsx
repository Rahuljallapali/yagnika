import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { homeForRole, safeNext } from '@/lib/roles';
import { RoleChooser } from './RoleChooser';
import { SectionHeading } from '@/components/brand/Ornament';
import { getI18n } from '@/lib/i18n/server';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.chooseRole };
}

export default async function RolePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next, '');
  const [{ user, profile }, { t }] = await Promise.all([getSession(), getI18n()]);
  if (!user) redirect(`/login?next=${encodeURIComponent('/onboarding/role')}`);
  if (profile?.role) redirect(homeForRole(profile.role));

  return (
    <div className="mandala-watermark mx-auto max-w-4xl px-4 py-12 sm:px-6 md:py-16">
      <SectionHeading
        as="h1"
        align="center"
        eyebrow={t.role.eyebrow}
        title={t.role.title}
        subtitle={t.role.subtitle}
      />
      <RoleChooser next={next} suggested={next.startsWith('/priest') ? 'PRIEST' : next.startsWith('/user') ? 'USER' : null} />
    </div>
  );
}
