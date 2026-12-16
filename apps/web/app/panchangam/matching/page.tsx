import type { Metadata } from 'next';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { MatchingForm } from '@/components/panchang/MatchingForm';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.matching, description: t.meta.matchingDescription, openGraph: { title: t.meta.matching, description: t.meta.matchingDescription } };
}

export default async function MatchingPage() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.matching.eyebrow} title={t.matching.title} subtitle={t.matching.subtitle} />
      <div className="mt-8">
        <MatchingForm />
      </div>
    </div>
  );
}
