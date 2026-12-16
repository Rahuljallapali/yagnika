import { redirect } from 'next/navigation';
import { isLocale, todayIST } from '@yagnika/shared';
import { festivalsPath, localizedPath } from '@/lib/festivals';

/** /festivals → this year's festival list. */
export default async function FestivalsIndex({ searchParams }: { searchParams: Promise<{ lang?: string | string[] }> }) {
  const { lang } = await searchParams;
  const path = festivalsPath(Number(todayIST().slice(0, 4)));
  redirect(typeof lang === 'string' && isLocale(lang) ? localizedPath(path, lang) : path);
}
