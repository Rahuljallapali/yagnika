'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { LocateFixed, MapPin, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react';
import {
  formatDateIST,
  formatTimeIST,
  formatTimeOnDayIST,
  getPanchang,
  recommendPoojas,
  type TimeWindow,
} from '@yagnika/shared';
import { getBrowserLocation } from '@/lib/geo';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';

export interface PanchangLocation {
  lat: number;
  lng: number;
  label: string;
}

function windowLabel(w: TimeWindow) {
  return `${formatTimeIST(w.start)} – ${formatTimeIST(w.end)}`;
}

function Row({ name, value, ends, accent }: { name: string; value: string; ends?: string; accent?: 'good' | 'bad' }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-line py-2.5 last:border-0">
      <dt className="text-xs font-semibold tracking-wider text-gold-deep uppercase">{name}</dt>
      <dd className="text-right">
        <span className={cn('font-semibold text-sandalwood', accent === 'good' && 'text-success', accent === 'bad' && 'text-danger')}>{value}</span>
        {ends && <span className="block text-xs text-muted">till {ends}</span>}
      </dd>
    </div>
  );
}

/**
 * Today's Panchang. Renders deterministically from the server-provided date + default location
 * (so SSR and hydration match), then upgrades to the browser's location when permitted.
 */
export function PanchangWidget({
  isoDate,
  initialLocation,
  poojas,
  compact = false,
}: {
  isoDate: string;
  initialLocation: PanchangLocation;
  poojas: { slug: string; name: string }[];
  compact?: boolean;
}) {
  const [loc, setLoc] = useState<PanchangLocation>(initialLocation);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  const p = useMemo(() => getPanchang(isoDate, loc.lat, loc.lng), [isoDate, loc.lat, loc.lng]);
  const recs = useMemo(() => {
    const names = new Map(poojas.map((x) => [x.slug, x.name]));
    const seen = new Set<string>();
    return recommendPoojas(p).filter((r) => names.has(r.slug) && !seen.has(r.slug) && seen.add(r.slug)).map((r) => ({ ...r, name: names.get(r.slug)! }));
  }, [p, poojas]);

  async function useMyLocation() {
    setLocating(true);
    setGeoError(null);
    try {
      const point = await getBrowserLocation();
      setLoc({ lat: point.lat, lng: point.lng, label: 'Your location' });
    } catch (e) {
      setGeoError(e instanceof Error ? e.message : 'Could not read your location.');
    } finally {
      setLocating(false);
    }
  }

  // Silently upgrade when the visitor has already granted location permission.
  useEffect(() => {
    let cancelled = false;
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
    navigator.permissions
      .query({ name: 'geolocation' })
      .then((status) => {
        if (status.state === 'granted' && !cancelled) {
          getBrowserLocation()
            .then((pt) => !cancelled && setLoc({ lat: pt.lat, lng: pt.lng, label: 'Your location' }))
            .catch(() => undefined);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const ref = p.date;

  return (
    <section aria-labelledby="panchang-title" className="card-arch overflow-hidden">
      <div className="bg-linear-to-br from-saffron via-saffron-dark to-vermilion px-5 pt-7 pb-5 text-white sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-heading text-xs tracking-[0.25em] text-sand-deep uppercase">Aaj ka Panchang</p>
            <h2 id="panchang-title" className="mt-1 text-2xl font-bold text-white">
              {p.vara} · {formatDateIST(`${isoDate}T12:00:00+05:30`)}
            </h2>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-sand">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {loc.label}
            </p>
          </div>
          <button
            type="button"
            onClick={useMyLocation}
            disabled={locating}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
          >
            {locating ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" aria-hidden />}
            {loc.label === 'Your location' ? 'Refresh location' : 'Use my location'}
          </button>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sunrise className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">Sunrise</p>
            <p className="font-semibold">{formatTimeIST(p.sunrise)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sunset className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">Sunset</p>
            <p className="font-semibold">{formatTimeIST(p.sunset)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Moon className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">Moon in</p>
            <p className="font-semibold">{p.moonRashi}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sun className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">Sun in</p>
            <p className="font-semibold">{p.sunRashi}</p>
          </div>
        </div>
      </div>

      {geoError && <p className="bg-red-50 px-5 py-2 text-xs text-danger">{geoError}</p>}

      <div className={cn('grid gap-x-8 px-5 py-4 sm:px-6', !compact && 'md:grid-cols-2')}>
        <dl>
          <Row name={`Tithi · ${p.tithi.paksha} Paksha`} value={p.tithi.label} ends={formatTimeOnDayIST(p.tithi.endsAt, ref)} />
          <Row name="Nakshatra" value={`${p.nakshatra.name}`} ends={formatTimeOnDayIST(p.nakshatra.endsAt, ref)} />
          <Row name="Yoga" value={p.yoga.name} ends={formatTimeOnDayIST(p.yoga.endsAt, ref)} accent={p.yoga.auspicious ? undefined : 'bad'} />
          <Row name="Karana" value={p.karana.name} ends={formatTimeOnDayIST(p.karana.endsAt, ref)} />
        </dl>
        <dl>
          <Row name="Abhijit Muhurat" value={windowLabel(p.abhijitMuhurat)} accent="good" />
          <Row name="Brahma Muhurat" value={windowLabel(p.brahmaMuhurat)} />
          <Row name="Rahu Kaal" value={windowLabel(p.rahuKaal)} accent="bad" />
          <Row name="Yamaganda" value={windowLabel(p.yamaganda)} accent="bad" />
          {!compact && <Row name="Gulika Kaal" value={windowLabel(p.gulikaKaal)} accent="bad" />}
        </dl>
      </div>

      <div className="border-t border-line bg-sand/50 px-5 py-4 sm:px-6">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
          <Sparkles className="h-4 w-4 text-saffron" aria-hidden /> Recommended today
        </h3>
        {recs.length === 0 ? (
          <p className="mt-2 text-sm text-sandalwood-soft">
            No special observance for the core poojas today — any pooja can be performed in a Shubha muhurat outside Rahu Kaal.
          </p>
        ) : (
          <ul className="mt-2 space-y-2">
            {recs.map((r) => (
              <li key={r.slug}>
                <Link href={`/poojas/${r.slug}`} className="group flex flex-col rounded-xl px-2 py-1.5 hover:bg-white/70 sm:flex-row sm:items-baseline sm:gap-2">
                  <span className="font-semibold text-vermilion group-hover:underline">{r.name}</span>
                  <span className="text-sm text-sandalwood-soft">{r.reason}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
