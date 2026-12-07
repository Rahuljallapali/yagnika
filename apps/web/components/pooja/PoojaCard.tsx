import Link from 'next/link';
import { Clock, IndianRupee } from 'lucide-react';
import { formatDuration, formatINR, type Pooja } from '@yagnika/shared';
import { PoojaArt } from '@/components/brand/PoojaArt';

export function PoojaCard({
  pooja,
  categoryName,
  href,
}: {
  pooja: Pick<Pooja, 'slug' | 'name' | 'name_sanskrit' | 'deity' | 'short_description' | 'duration_minutes' | 'base_dakshina' | 'samagri_kit_price' | 'occasions'>;
  categoryName?: string | null;
  href?: string;
}) {
  return (
    <Link
      href={href ?? `/poojas/${pooja.slug}`}
      className="card-arch group flex h-full flex-col overflow-hidden p-2 transition hover:-translate-y-1 hover:shadow-xl focus-visible:-translate-y-1"
    >
      <PoojaArt deity={pooja.deity} slug={pooja.slug} className="h-40" />
      <div className="flex flex-1 flex-col px-3 pt-4 pb-3">
        {categoryName && <p className="eyebrow">{categoryName}</p>}
        <h3 className="mt-1 text-lg leading-snug font-bold group-hover:text-vermilion">{pooja.name}</h3>
        {pooja.name_sanskrit && <p className="font-deva text-sm text-sandalwood-soft">{pooja.name_sanskrit}</p>}
        <p className="mt-2 line-clamp-2 text-sm text-sandalwood-soft">{pooja.short_description}</p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-sm">
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock className="h-4 w-4" aria-hidden /> {formatDuration(pooja.duration_minutes)}
          </span>
          <span className="inline-flex items-center gap-1 font-bold text-vermilion">
            <IndianRupee className="h-4 w-4" aria-hidden />
            <span className="sr-only">Dakshina from</span>
            {formatINR(pooja.base_dakshina).replace('₹', '')}
          </span>
        </div>
      </div>
    </Link>
  );
}
