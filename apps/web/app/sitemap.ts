import type { MetadataRoute } from 'next';
import { LOCALE_TAGS, LOCALES, todayIST } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { siteUrl } from '@/lib/env';
import { festivalDays, festivalsPath, localizedPath } from '@/lib/festivals';
import { getStotraList } from '@/lib/stotras';
import { createClient } from '@/lib/supabase/server';

type Entry = MetadataRoute.Sitemap[number];

/** Listed Pandits (priest_directory holds only approved, active ones). */
async function panditIds(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.from('priest_directory').select('id').limit(5000);
  return error ? [] : ((data ?? []) as { id: string }[]).map((r) => r.id);
}

/** One entry per language version of a page, each listing all of them (hreflang). */
function inEveryLanguage(path: string, base: string, priority: number): Entry[] {
  const languages = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], `${base}${localizedPath(path, l)}`]));
  return LOCALES.map((l) => ({ url: `${base}${localizedPath(path, l)}`, changeFrequency: 'monthly', priority, alternates: { languages } }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const year = Number(todayIST().slice(0, 4));
  const [poojas, stotras, pandits] = await Promise.all([getActivePoojas().catch(() => []), getStotraList().catch(() => []), panditIds().catch(() => [])]);

  const pages: Entry[] = [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/poojas`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/panchangam`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/panchangam/jathakam`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/panchangam/matching`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/panchangam/muhurat`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/stotras`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/japa`, changeFrequency: 'monthly', priority: 0.6 },
    ...poojas.map((p): Entry => ({ url: `${base}/poojas/${p.slug}`, changeFrequency: 'weekly', priority: 0.8 })),
    ...stotras.map((s): Entry => ({ url: `${base}/stotras/${s.slug}`, changeFrequency: 'monthly', priority: 0.6 })),
  ];

  for (const id of pandits) pages.push(...inEveryLanguage(`/pandits/${id}`, base, 0.5));

  // Festival pages for this year and next.
  for (const y of [year, year + 1]) {
    pages.push(...inEveryLanguage(festivalsPath(y), base, 0.7));
    const ids = new Set(festivalDays(y).flatMap((d) => d.festivals));
    for (const id of ids) pages.push(...inEveryLanguage(festivalsPath(y, id), base, 0.7));
  }
  return pages;
}
