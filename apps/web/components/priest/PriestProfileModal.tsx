'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ExternalLink, MapPin } from 'lucide-react';
import { localized, priestGallery, type NearbyPriest, type Pooja, type PriestPublic, type Review } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, Stars } from '@/components/ui/Feedback';
import { AVATAR_BUCKET } from '@/lib/images';
import { PriestAvatar, RatingInline, VerifiedBadge } from '@/components/priest/PriestCard';

export function PriestProfileModal({
  priest,
  onClose,
  footer,
}: {
  priest: (PriestPublic & Partial<Pick<NearbyPriest, 'distance_km'>>) | null;
  onClose: () => void;
  footer?: React.ReactNode;
}) {
  const { locale, t, fmt, err: errText } = useI18n();
  const pc = t.priestCard;
  // Results are tagged with the priest they belong to, so switching profiles never shows stale reviews.
  const [loaded, setLoaded] = useState<{
    priestId: string;
    reviews: Review[] | null;
    error: string | null;
    poojas: Pick<Pooja, 'slug' | 'name' | 'translations'>[];
    gallery: string[];
  } | null>(null);
  const priestId = priest?.id ?? null;
  const current = loaded && loaded.priestId === priestId ? loaded : null;
  const reviews = current?.reviews ?? null;
  const error = current?.error ?? null;
  const specSlugs = priest?.specializations.join(',') ?? '';

  useEffect(() => {
    if (!priestId) return;
    let cancelled = false;
    const supabase = createClient();
    const slugs = specSlugs ? specSlugs.split(',') : [];
    Promise.all([
      supabase.from('reviews').select('*').eq('priest_id', priestId).order('created_at', { ascending: false }).limit(30),
      // Specialisations are pooja slugs — look up their names in the active language.
      slugs.length ? supabase.from('poojas').select('slug, name, translations').in('slug', slugs) : Promise.resolve({ data: [] }),
      // Pooja photos (an error just means none — e.g. before the gallery migration)
      supabase.from('priest_directory').select('gallery').eq('id', priestId).maybeSingle(),
    ]).then(([{ data, error: err }, { data: poojaRows }, { data: galleryRow, error: galleryErr }]) => {
      if (cancelled) return;
      setLoaded({
        priestId,
        reviews: err ? null : ((data ?? []) as Review[]),
        error: err ? errText(err) : null,
        poojas: (poojaRows ?? []) as Pick<Pooja, 'slug' | 'name' | 'translations'>[],
        gallery: galleryErr ? [] : priestGallery(galleryRow as { gallery?: string[] } | null),
      });
    });
    return () => {
      cancelled = true;
    };
  }, [priestId, specSlugs, errText]);
  const photoUrl = (path: string) => createClient().storage.from(AVATAR_BUCKET).getPublicUrl(path).data.publicUrl;
  const specName = (slug: string) => {
    const row = current?.poojas.find((p) => p.slug === slug);
    return row ? localized(row, 'name', locale) : slug.replace(/-/g, ' ');
  };

  return (
    <Modal open={!!priest} onClose={onClose} title={priest?.full_name ?? pc.profileTitle} size="lg" footer={footer}>
      {priest && (
        <div>
          <div className="flex items-center gap-4">
            <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={72} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
                <VerifiedBadge />
              </div>
              <p className="mt-1 text-sm text-sandalwood-soft">
                {fmt(pc.experienceLine, { years: priest.years_experience, n: priest.completed_count })}
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-sandalwood-soft">
                <MapPin className="h-3.5 w-3.5 text-saffron" aria-hidden /> {priest.base_city}
                {typeof priest.distance_km === 'number' && ` · ${fmt(pc.fromYou, { n: Number(priest.distance_km).toFixed(1) })}`}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            {[
              [pc.fields.qualification, priest.vedic_qualification],
              [pc.fields.pathshala, priest.vedic_school],
              [pc.fields.gotra, priest.gotra],
              [pc.fields.languages, priest.languages.map((l) => t.priestForm.languageNames[l] ?? l).join(', ')],
              [pc.fields.specialisations, priest.specializations.length ? priest.specializations.map(specName).join(', ') : pc.allPoojas],
              [pc.fields.radius, fmt(t.common.km, { n: priest.service_radius_km })],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="rounded-xl bg-sand/60 px-3 py-2">
                  <dt className="text-xs font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
                  <dd className="mt-0.5 text-sandalwood">{v}</dd>
                </div>
              ))}
          </dl>

          {priest.bio && <p className="mt-4 font-display text-sandalwood italic">“{priest.bio}”</p>}

          {current && current.gallery.length > 0 && (
            <>
              <h3 className="mt-6 text-base font-bold">{pc.photos}</h3>
              <ul className="mt-2 grid grid-cols-3 gap-2">
                {current.gallery.map((path) => (
                  <li key={path} className="aspect-[4/3] overflow-hidden rounded-lg border border-line bg-sand">
                    <a href={photoUrl(path)} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photoUrl(path)} alt={fmt(pc.photoAlt, { name: priest.full_name })} loading="lazy" className="h-full w-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}

          <p className="mt-4">
            <Link href={`/pandits/${priest.id}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
              {pc.fullProfile} <ExternalLink className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </p>

          <h3 className="mt-6 text-base font-bold">{pc.reviews}</h3>
          {error && <Alert tone="error">{error}</Alert>}
          {!reviews && !error && (
            <p className="mt-2 text-sm text-muted">
              <Spinner label={pc.loadingReviews} />
            </p>
          )}
          {reviews && reviews.length === 0 && <p className="mt-2 text-sm text-muted">{pc.noReviews}</p>}
          {reviews && reviews.length > 0 && (
            <ul className="mt-2 space-y-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-xl border border-line bg-white/80 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sandalwood">{r.reviewer_name}</span>
                    <Stars value={r.rating} />
                  </div>
                  {r.comment && <p className="mt-1 text-sm text-ink/85">{r.comment}</p>}
                  <p className="mt-1 text-xs text-muted">{formatDateL(r.created_at, locale)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
