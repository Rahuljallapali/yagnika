import type { MetadataRoute } from 'next';
import { LOCALE_TAGS, LOCALES, todayIST } from '@yagnika/shared';
import { getActivePoojas } from '@/lib/data';
import { siteUrl } from '@/lib/env';
import { festivalDays, festivalsPath, localizedPath } from '@/lib/festivals';
import { getStotraList } from '@/lib/stotras';

type Entry = MetadataRoute.Sitemap[number];

/** One entry per language version of a page, each listing all of them (hreflang). */
function inEveryLanguage(path: string, base: string, priority: number): Entry[] {
  const languages = Object.fromEntries(LOCALES.map((l) => [LOCALE_TAGS[l], `${base}${localizedPath(path, l)}`]));
  return LOCALES.map((l) => ({ url: `${base}${localizedPath(path, l)}`, changeFrequency: 'monthly', priority, alternates: { languages } }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const year = Number(todayIST().slice(0, 4));
  const [poojas, stotras] = await Promise.all([getActivePoojas().catch(() => []), getStotraList().catch(() => [])]);

  const pages: Entry[] = [
    { url: `${base}/`, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/poojas`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/panchangam`, changeFrequency: 'daily', priority: 0.8 },
    { url: `${base}/panchangam/jathakam`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${base}/stotras`, changeFrequency: 'weekly', priority: 0.7 },
    { url: `${base}/japa`, changeFrequency: 'monthly', priority: 0.6 },
    ...poojas.map((p): Entry => ({ url: `${base}/poojas/${p.slug}`, changeFrequency: 'weekly', priority: 0.8 })),
    ...stotras.map((s): Entry => ({ url: `${base}/stotras/${s.slug}`, changeFrequency: 'monthly', priority: 0.6 })),
  ];

  // Festival pages for this year and next.
  for (const y of [year, year + 1]) {
    pages.push(...inEveryLanguage(festivalsPath(y), base, 0.7));
    const ids = new Set(festivalDays(y).flatMap((d) => d.festivals));
    for (const id of ids) pages.push(...inEveryLanguage(festivalsPath(y, id), base, 0.7));
  }
  return pages;
}
