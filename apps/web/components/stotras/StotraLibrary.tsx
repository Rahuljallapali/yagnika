'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { BadgeCheck, BookOpenText, Heart, Search } from 'lucide-react';
import { STOTRA_CATEGORIES, STOTRA_CATEGORY_LABELS, stotraTitle, type StotraCategory, type StotraListItem } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { EmptyState } from '@/components/ui/Feedback';
import { useStotraFavourites } from './useStotraPrefs';

type Filter = StotraCategory | 'ALL' | 'FAV';

/** Stotra library: category chips, favourites, search. */
export function StotraLibrary({ items }: { items: StotraListItem[] }) {
  const { locale, t } = useI18n();
  const s = t.stotras;
  const { favourites } = useStotraFavourites();
  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');

  const categories = useMemo(() => STOTRA_CATEGORIES.filter((c) => items.some((i) => i.category === c)), [items]);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (filter === 'FAV' ? !favourites.has(i.slug) : filter !== 'ALL' && i.category !== filter) return false;
      if (!q) return true;
      return [i.title, i.titles?.te, i.titles?.hi, i.deity].some((v) => v?.toLowerCase().includes(q));
    });
  }, [items, filter, query, favourites]);

  if (items.length === 0) return <EmptyState title={s.empty} />;

  const chip = (value: Filter, label: string) => (
    <button key={value} type="button" className="chip" aria-pressed={filter === value} onClick={() => setFilter(value)}>
      {value === 'FAV' && <Heart className="h-3.5 w-3.5" aria-hidden />}
      {label}
    </button>
  );

  return (
    <div className="space-y-5">
      <label className="relative block max-w-md">
        <span className="sr-only">{s.search}</span>
        <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
        <input type="search" className="input pl-9" placeholder={s.searchPlaceholder} value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={s.title}>
        {chip('ALL', s.all)}
        {categories.map((c) => chip(c, STOTRA_CATEGORY_LABELS[c][locale]))}
        {chip('FAV', s.favourites)}
      </div>

      {shown.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">{filter === 'FAV' && !query ? s.noFavourites : s.noResults}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((i) => (
            <li key={i.id}>
              <Link href={`/stotras/${i.slug}`} className="card flex h-full items-start gap-3 p-4 transition hover:border-saffron">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sand text-gold-deep">
                  <BookOpenText className="h-4.5 w-4.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading font-bold text-sandalwood">{stotraTitle(i, locale)}</span>
                  {locale !== 'en' && stotraTitle(i, locale) !== i.title && <span className="block text-sm text-sandalwood-soft">{i.title}</span>}
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    {STOTRA_CATEGORY_LABELS[i.category][locale]}
                    {i.reviewed && (
                      <span className="inline-flex items-center gap-0.5 text-success">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> {s.verified}
                      </span>
                    )}
                  </span>
                </span>
                {favourites.has(i.slug) && <Heart className="h-4 w-4 shrink-0 fill-vermilion text-vermilion" aria-label={s.favourites} />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
