import type { Metadata } from 'next';
import { localized, type Translations } from '@yagnika/shared';
import { getActivePoojas, getCategories, getHelpline } from '@/lib/data';
import { Helpline } from '@/components/layout/Helpline';
import { getI18n } from '@/lib/i18n/server';
import { SectionHeading } from '@/components/brand/Ornament';
import { PoojaCard } from '@/components/pooja/PoojaCard';
import { EmptyState } from '@/components/ui/Feedback';
import { CatalogFilters } from './CatalogFilters';
import { DURATION_BUCKETS, type DurationBucket } from '@/lib/catalog';

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.meta.poojas, description: t.meta.poojasDescription };
}

/** The searchable translated fields (all languages) — the same fields English search uses. */
const SEARCH_FIELDS = ['name', 'deity', 'short_description', 'occasions'];
function translationText(tr: Translations | null | undefined): string {
  const out: string[] = [];
  for (const lang of Object.values(tr ?? {})) {
    for (const key of SEARCH_FIELDS) {
      const v = (lang as Record<string, unknown> | undefined)?.[key];
      if (typeof v === 'string') out.push(v);
      else if (Array.isArray(v)) out.push(...v.filter((x): x is string => typeof x === 'string'));
    }
  }
  return out.join(' ');
}

type SP = { q?: string; category?: string; deity?: string; occasion?: string; duration?: string; max?: string };

export default async function PoojasPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const [{ locale, t, fmt }, poojas, categories] = await Promise.all([getI18n(), getActivePoojas(), getCategories()]);
  const helpline = await getHelpline(locale);

  // Filter values stay English (stable URLs); labels are shown in the active language.
  const deityLabels = new Map<string, string>();
  const occasionLabels = new Map<string, string>();
  for (const p of poojas) {
    if (!deityLabels.has(p.deity)) deityLabels.set(p.deity, localized(p, 'deity', locale));
    const lo = localized(p, 'occasions', locale);
    p.occasions.forEach((o, i) => {
      if (!occasionLabels.has(o) || occasionLabels.get(o) === o) occasionLabels.set(o, Array.isArray(lo) && lo.length === p.occasions.length ? lo[i] : o);
    });
  }
  const byLabel = (a: [string, string], b: [string, string]) => a[1].localeCompare(b[1]);
  const deities = [...deityLabels.entries()].sort(byLabel).map(([value, label]) => ({ value, label }));
  const occasions = [...occasionLabels.entries()].sort(byLabel).map(([value, label]) => ({ value, label }));
  const prices = poojas.map((p) => p.base_dakshina);
  const priceMin = prices.length ? Math.min(...prices) : 0;
  const priceMax = prices.length ? Math.max(...prices) : 0;

  const q = (sp.q ?? '').trim().toLowerCase();
  const max = sp.max ? Number(sp.max) : null;
  const bucket = DURATION_BUCKETS.find((b) => b.id === sp.duration) as (typeof DURATION_BUCKETS)[number] | undefined;

  const filtered = poojas.filter((p) => {
    if (q) {
      // Matches English, Telugu and Hindi names / deities / occasions / categories.
      const hay = [
        p.name,
        p.name_sanskrit ?? '',
        p.deity,
        p.short_description,
        ...p.occasions,
        p.pooja_categories?.name ?? '',
        translationText(p.translations),
        translationText(p.pooja_categories?.translations),
      ]
        .join(' ')
        .toLowerCase();
      if (!q.split(/\s+/).every((term) => hay.includes(term))) return false;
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
        eyebrow={t.catalog.eyebrow}
        title={t.catalog.title}
        subtitle={t.catalog.subtitle}
      />
      <div className="mt-8 grid gap-8 lg:grid-cols-[280px_1fr]">
        <CatalogFilters
          categories={categories.map((c) => ({ slug: c.slug, name: localized(c, 'name', locale) }))}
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
            {fmt(t.catalog.count, { shown: filtered.length, total: poojas.length })}
          </p>
          {filtered.length === 0 ? (
            <div className="space-y-6">
              <EmptyState title={t.catalog.noMatchTitle}>{t.catalog.noMatchText}</EmptyState>
              <Helpline info={helpline} variant="block" />
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((p) => (
                <PoojaCard
                  key={p.id}
                  pooja={p}
                  categoryName={p.pooja_categories ? localized(p.pooja_categories, 'name', locale) : null}
                  categorySlug={p.pooja_categories?.slug}
                />
              ))}
            </div>
          )}
          {filtered.length > 0 && <Helpline info={helpline} variant="block" className="mt-10" />}
        </div>
      </div>
    </div>
  );
}
