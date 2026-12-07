'use client';

import { BookOpen, Check, Languages, MapPin, ScrollText, Star } from 'lucide-react';
import type { NearbyPriest, PriestPublic } from '@yagnika/shared';
import { cn, initials } from '@/lib/utils';

export function PriestAvatar({ name, url, size = 56 }: { name: string; url: string | null; size?: number }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" width={size} height={size} className="shrink-0 rounded-full border-2 border-gold object-cover" style={{ width: size, height: size }} referrerPolicy="no-referrer" />;
  }
  return (
    <span
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-full border-2 border-gold bg-linear-to-br from-saffron to-vermilion font-heading font-bold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials(name)}
    </span>
  );
}

export function RatingInline({ avg, count }: { avg: number; count: number }) {
  if (!count) return <span className="text-xs font-semibold text-gold-deep">New on Yagnika</span>;
  return (
    <span className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood">
      <Star className="h-4 w-4 fill-gold text-gold" aria-hidden />
      {Number(avg).toFixed(1)} <span className="font-normal text-muted">({count})</span>
    </span>
  );
}

export function PriestCard({
  priest,
  selected,
  onSelect,
  onViewProfile,
}: {
  priest: NearbyPriest | (PriestPublic & { distance_km?: number });
  selected?: boolean;
  onSelect?: () => void;
  onViewProfile?: () => void;
}) {
  return (
    <div className={cn('card-arch flex flex-col px-4 pt-6 pb-4 transition', selected && 'border-saffron ring-4 ring-saffron/20')}>
      <div className="flex gap-3">
        <PriestAvatar name={priest.full_name} url={priest.avatar_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-bold text-sandalwood">{priest.full_name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
            {typeof priest.distance_km === 'number' && (
              <span className="inline-flex items-center gap-1 text-sm text-sandalwood-soft">
                <MapPin className="h-3.5 w-3.5 text-saffron" aria-hidden /> {Number(priest.distance_km).toFixed(1)} km away
              </span>
            )}
          </div>
        </div>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm text-sandalwood-soft">
        {priest.vedic_qualification && (
          <div className="flex gap-2">
            <dt className="sr-only">Qualification / Shakha</dt>
            <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd>{priest.vedic_qualification}</dd>
          </div>
        )}
        {priest.vedic_school && (
          <div className="flex gap-2">
            <dt className="sr-only">Pathshala</dt>
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd className="line-clamp-1">{priest.vedic_school}</dd>
          </div>
        )}
        {priest.languages.length > 0 && (
          <div className="flex gap-2">
            <dt className="sr-only">Languages</dt>
            <Languages className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd>{priest.languages.join(', ')}</dd>
          </div>
        )}
      </dl>
      <p className="mt-2 text-xs text-muted">
        {priest.years_experience} yrs experience · {priest.completed_count} poojas on Yagnika{priest.gotra ? ` · ${priest.gotra} gotra` : ''}
      </p>
      {(onSelect || onViewProfile) && (
        <div className="mt-4 flex gap-2">
          {onViewProfile && (
            <button type="button" className="btn-outline btn-sm flex-1" onClick={onViewProfile}>
              View profile
            </button>
          )}
          {onSelect && (
            <button type="button" className={cn(selected ? 'btn-primary' : 'btn-outline', 'btn-sm flex-1')} aria-pressed={selected} onClick={onSelect}>
              {selected ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Selected
                </>
              ) : (
                'Choose'
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
