import type { Metadata } from 'next';
import { isMuhuratOccasion } from '@yagnika/shared';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { MuhuratFinder } from '@/components/panchang/MuhuratFinder';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.muhurat, description: t.meta.muhuratDescription, openGraph: { title: t.meta.muhurat, description: t.meta.muhuratDescription } };
}

export default async function MuhuratPage({ searchParams }: { searchParams: Promise<{ occasion?: string }> }) {
  const [{ t }, sp] = await Promise.all([getI18n(), searchParams]);
  const occasion = sp.occasion?.toUpperCase();
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading as="h1" eyebrow={t.muhuratFinder.eyebrow} title={t.muhuratFinder.title} subtitle={t.muhuratFinder.subtitle} />
      <div className="mt-8">
        <MuhuratFinder initialOccasion={isMuhuratOccasion(occasion) ? occasion : undefined} />
      </div>
    </div>
  );
}
