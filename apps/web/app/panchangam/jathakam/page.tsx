import type { Metadata } from 'next';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { JathakamForm } from '@/components/panchang/JathakamForm';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.jathakam, description: t.meta.jathakamDescription };
}

export default async function JathakamPage() {
  const { t } = await getI18n();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.jathakam.eyebrow} title={t.jathakam.title} subtitle={t.jathakam.subtitle} />
      <div className="mt-8">
        <JathakamForm />
      </div>
    </div>
  );
}
