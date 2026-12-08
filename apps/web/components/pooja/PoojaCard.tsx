'use client';

import Link from 'next/link';
import { Clock, IndianRupee } from 'lucide-react';
import { formatINR, localized, type Pooja } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatPoojaDurationL, formatStartingPriceL } from '@/lib/i18n/format';
import { PoojaImage } from '@/components/media/PoojaImage';

export function PoojaCard({
  pooja,
  categoryName,
  categorySlug,
  href,
}: {
  pooja: Pick<
    Pooja,
    | 'slug'
    | 'name'
    | 'name_sanskrit'
    | 'deity'
    | 'short_description'
    | 'duration_minutes'
    | 'duration_max_minutes'
    | 'base_dakshina'
    | 'price_varies'
    | 'occasions'
    | 'translations'
    | 'image_url'
  >;
  /** Already localised */
  categoryName?: string | null;
  categorySlug?: string | null;
  href?: string;
}) {
  const { locale, t } = useI18n();
  const name = localized(pooja, 'name', locale);
  return (
    <Link
      href={href ?? `/poojas/${pooja.slug}`}
      className="card-arch group flex h-full flex-col overflow-hidden p-2 transition hover:-translate-y-1 hover:shadow-xl focus-visible:-translate-y-1"
    >
      <PoojaImage pooja={{ ...pooja, categorySlug }} alt={name} className="transition duration-300 group-hover:brightness-105" />
      <div className="flex flex-1 flex-col px-3 pt-4 pb-3">
        {categoryName && <p className="eyebrow">{categoryName}</p>}
        <h3 className="mt-1 text-lg leading-snug font-bold group-hover:text-vermilion">{name}</h3>
        {pooja.name_sanskrit && pooja.name_sanskrit !== name && <p className="font-deva text-sm text-sandalwood-soft">{pooja.name_sanskrit}</p>}
        {locale !== 'en' && name !== pooja.name && (
          <p lang="en" className="text-xs text-muted">
            {pooja.name}
          </p>
        )}
        <p className="mt-2 line-clamp-2 text-sm text-sandalwood-soft">{localized(pooja, 'short_description', locale)}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm">
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock className="h-4 w-4" aria-hidden /> {formatPoojaDurationL(pooja, locale)}
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-vermilion">
            <IndianRupee className="h-4 w-4" aria-hidden />
            <span className="sr-only">{t.catalog.dakshinaFrom}</span>
            {formatStartingPriceL(formatINR(pooja.base_dakshina).replace('₹', ''), pooja.price_varies, locale)}
          </span>
        </div>
      </div>
    </Link>
  );
}
