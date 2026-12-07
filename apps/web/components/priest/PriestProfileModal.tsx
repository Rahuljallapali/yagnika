'use client';

import { useEffect, useState } from 'react';
import { MapPin } from 'lucide-react';
import { formatDateIST, type NearbyPriest, type PriestPublic, type Review } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { errorMessage } from '@/lib/utils';
import { Modal } from '@/components/ui/Modal';
import { Alert, Spinner, Stars } from '@/components/ui/Feedback';
import { PriestAvatar, RatingInline } from '@/components/priest/PriestCard';

export function PriestProfileModal({
  priest,
  onClose,
  footer,
}: {
  priest: (PriestPublic & Partial<Pick<NearbyPriest, 'distance_km'>>) | null;
  onClose: () => void;
  footer?: React.ReactNode;
}) {
  // Results are tagged with the priest they belong to, so switching profiles never shows stale reviews.
  const [loaded, setLoaded] = useState<{ priestId: string; reviews: Review[] | null; error: string | null } | null>(null);
  const priestId = priest?.id ?? null;
  const current = loaded && loaded.priestId === priestId ? loaded : null;
  const reviews = current?.reviews ?? null;
  const error = current?.error ?? null;

  useEffect(() => {
    if (!priestId) return;
    let cancelled = false;
    createClient()
      .from('reviews')
      .select('*')
      .eq('priest_id', priestId)
      .order('created_at', { ascending: false })
      .limit(30)
      .then(({ data, error: err }) => {
        if (cancelled) return;
        setLoaded({ priestId, reviews: err ? null : ((data ?? []) as Review[]), error: err ? errorMessage(err) : null });
      });
    return () => {
      cancelled = true;
    };
  }, [priestId]);

  return (
    <Modal open={!!priest} onClose={onClose} title={priest?.full_name ?? 'Pandit profile'} size="lg" footer={footer}>
      {priest && (
        <div>
          <div className="flex items-center gap-4">
            <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={72} />
            <div>
              <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
              <p className="mt-1 text-sm text-sandalwood-soft">
                {priest.years_experience} years experience · {priest.completed_count} poojas on Yagnika
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1 text-sm text-sandalwood-soft">
                <MapPin className="h-3.5 w-3.5 text-saffron" aria-hidden /> {priest.base_city}
                {typeof priest.distance_km === 'number' && ` · ${Number(priest.distance_km).toFixed(1)} km from you`}
              </p>
            </div>
          </div>

          <dl className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            {[
              ['Vedic qualification / Shakha', priest.vedic_qualification],
              ['Pathshala / Gurukula', priest.vedic_school],
              ['Gotra', priest.gotra],
              ['Languages', priest.languages.join(', ')],
              ['Specialisations', priest.specializations.length ? priest.specializations.map((s) => s.replace(/-/g, ' ')).join(', ') : 'Performs all poojas'],
              ['Service radius', `${priest.service_radius_km} km`],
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

          <h3 className="mt-6 text-base font-bold">Reviews</h3>
          {error && <Alert tone="error">{error}</Alert>}
          {!reviews && !error && (
            <p className="mt-2 text-sm text-muted">
              <Spinner label="Loading reviews…" />
            </p>
          )}
          {reviews && reviews.length === 0 && <p className="mt-2 text-sm text-muted">No reviews yet.</p>}
          {reviews && reviews.length > 0 && (
            <ul className="mt-2 space-y-3">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-xl border border-line bg-white/80 px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sandalwood">{r.reviewer_name}</span>
                    <Stars value={r.rating} />
                  </div>
                  {r.comment && <p className="mt-1 text-sm text-ink/85">{r.comment}</p>}
                  <p className="mt-1 text-xs text-muted">{formatDateIST(r.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
