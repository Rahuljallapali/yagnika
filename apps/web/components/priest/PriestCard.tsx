'use client';

import { BadgeCheck, BookOpen, Check, Languages, MapPin, ScrollText, Star } from 'lucide-react';
import type { NearbyPriest, PriestPublic } from '@yagnika/shared';
import { cn, initials } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';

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

/** Every Pandit devotees can see has passed ID and Vedic-credential checks (priest_directory). */
export function VerifiedBadge({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <span
      title={t.priestCard.verifiedHint}
      className={cn('inline-flex items-center gap-1 rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-success ring-1 ring-success/30', className)}
    >
      <BadgeCheck className="h-3.5 w-3.5" aria-hidden />
      {t.priestCard.verified}
      <span className="sr-only">: {t.priestCard.verifiedHint}</span>
    </span>
  );
}

export function RatingInline({ avg, count }: { avg: number; count: number }) {
  const { t } = useI18n();
  if (!count) return <span className="text-xs font-semibold text-gold-deep">{t.priestCard.newOn}</span>;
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
  const { t, fmt } = useI18n();
  return (
    <div className={cn('card-arch flex flex-col px-4 pt-6 pb-4 transition', selected && 'border-saffron ring-4 ring-saffron/20')}>
      <div className="flex gap-3">
        <PriestAvatar name={priest.full_name} url={priest.avatar_url} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-heading text-base font-bold text-sandalwood">{priest.full_name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
            <VerifiedBadge />
            {typeof priest.distance_km === 'number' && (
              <span className="inline-flex items-center gap-1 text-sm text-sandalwood-soft">
                <MapPin className="h-3.5 w-3.5 text-saffron" aria-hidden /> {fmt(t.common.kmAway, { n: Number(priest.distance_km).toFixed(1) })}
              </span>
            )}
          </div>
        </div>
      </div>
      <dl className="mt-3 space-y-1.5 text-sm text-sandalwood-soft">
        {priest.vedic_qualification && (
          <div className="flex gap-2">
            <dt className="sr-only">{t.priestCard.qualification}</dt>
            <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd>{priest.vedic_qualification}</dd>
          </div>
        )}
        {priest.vedic_school && (
          <div className="flex gap-2">
            <dt className="sr-only">{t.priestCard.pathshala}</dt>
            <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd className="line-clamp-1">{priest.vedic_school}</dd>
          </div>
        )}
        {priest.languages.length > 0 && (
          <div className="flex gap-2">
            <dt className="sr-only">{t.priestCard.languages}</dt>
            <Languages className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />
            <dd>{priest.languages.map((l) => t.priestForm.languageNames[l] ?? l).join(', ')}</dd>
          </div>
        )}
      </dl>
      <p className="mt-2 text-xs text-muted">
        {fmt(t.priestCard.experience, { years: priest.years_experience })} · {fmt(t.priestCard.poojasDone, { n: priest.completed_count })}
        {priest.gotra ? ` · ${fmt(t.priestCard.gotra, { gotra: priest.gotra })}` : ''}
      </p>
      {(onSelect || onViewProfile) && (
        <div className="mt-4 flex gap-2">
          {onViewProfile && (
            <button type="button" className="btn-outline btn-sm flex-1" onClick={onViewProfile}>
              {t.priestCard.viewProfile}
            </button>
          )}
          {onSelect && (
            <button type="button" className={cn(selected ? 'btn-primary' : 'btn-outline', 'btn-sm flex-1')} aria-pressed={selected} onClick={onSelect}>
              {selected ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> {t.priestCard.selected}
                </>
              ) : (
                t.priestCard.choose
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
