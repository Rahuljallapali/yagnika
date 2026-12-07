import type { Metadata } from 'next';
import { getActivePoojas, getCategories } from '@/lib/data';
import { SectionHeading } from '@/components/brand/Ornament';
import { PoojaCard } from '@/components/pooja/PoojaCard';
import { EmptyState } from '@/components/ui/Feedback';
import { CatalogFilters } from './CatalogFilters';
import { DURATION_BUCKETS, type DurationBucket } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Poojas',
  description: 'Browse Vedic poojas, homams and abhishekams with Dakshina, duration and full Samagri lists.',
};

type SP = { q?: string; category?: string; deity?: string; occasion?: string; duration?: string; max?: string };

export default async function PoojasPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [poojas, categories] = await Promise.all([getActivePoojas(), getCategories()]);

  const deities = [...new Set(poojas.map((p) => p.deity))].sort();
  const occasions = [...new Set(poojas.flatMap((p) => p.occasions))].sort();
  const prices = poojas.map((p) => p.base_dakshina);
  const priceMin = prices.length ? Math.min(...prices) : 0;
  const priceMax = prices.length ? Math.max(...prices) : 0;

  const q = (sp.q ?? '').trim().toLowerCase();
  const max = sp.max ? Number(sp.max) : null;
  const bucket = DURATION_BUCKETS.find((b) => b.id === sp.duration) as (typeof DURATION_BUCKETS)[number] | undefined;

  const filtered = poojas.filter((p) => {
    if (q) {
      const hay = [p.name, p.name_sanskrit ?? '', p.deity, p.short_description, ...p.occasions, p.pooja_categories?.name ?? ''].join(' ').toLowerCase();
      if (!q.split(/\s+/).every((t) => hay.includes(t))) return false;
    }
    if (sp.category && p.pooja_categories?.slug !== sp.category) return false;
    if (sp.deity && p.deity !== sp.deity) return false;
    if (sp.occasion && !p.occasions.includes(sp.occasion)) return false;
    if (bucket && !(p.duration_minutes >= bucket.min && p.duration_minutes <= bucket.max)) return false;
    if (max !== null && Number.isFinite(max) && p.base_dakshina > max) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <SectionHeading
        as="h1"
        eyebrow="Catalogue"
        title="Poojas & Homams"
        subtitle="Every ritual lists its significance, duration, Dakshina and complete Samagri — choose with clarity."
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <CatalogFilters
          categories={categories.map((c) => ({ slug: c.slug, name: c.name }))}
          deities={deities}
          occasions={occasions}
          priceMin={priceMin}
          priceMax={priceMax}
          current={{
            q: sp.q ?? '',
            category: sp.category ?? '',
            deity: sp.deity ?? '',
            occasion: sp.occasion ?? '',
            duration: (bucket?.id ?? '') as DurationBucket | '',
            max: max !== null && Number.isFinite(max) ? max : null,
          }}
        />
        <div>
          <p className="mb-4 text-sm text-muted" aria-live="polite">
            {filtered.length} of {poojas.length} poojas
          </p>
          {filtered.length === 0 ? (
            <EmptyState title="No poojas match these filters">Try clearing a filter or searching for a deity or occasion.</EmptyState>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((p) => (
                <PoojaCard key={p.id} pooja={p} categoryName={p.pooja_categories?.name} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
