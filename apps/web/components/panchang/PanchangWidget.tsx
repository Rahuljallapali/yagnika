'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { LocateFixed, MapPin, Moon, Sparkles, Sun, Sunrise, Sunset } from 'lucide-react';
import { formatTimeIST, getPanchang, localizePanchang, PANCHANG_LABELS, panchangShareCard, recommendPoojas, type TimeWindow } from '@yagnika/shared';
import { geoErrorCode, getBrowserLocation, type GeoErrorCode } from '@/lib/geo';
import { formatDateL, formatDayLongL, formatTimeOnDayL } from '@/lib/i18n/format';
import { useI18n } from '@/lib/i18n/client';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';
import { ShareCardButton } from '@/components/share/ShareCardButton';

export interface PanchangLocation {
  lat: number;
  lng: number;
  /** null = "your location" (shown translated) */
  label: string | null;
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
        {ends && <span className="block text-xs text-muted">{ends}</span>}
      </dd>
    </div>
  );
}

/**
 * Today's Panchangam in the active language. Renders deterministically from the server-provided
 * date + default location (so SSR and hydration match), then upgrades to the browser's location.
 */
export function PanchangWidget({
  isoDate,
  initialLocation,
  poojas,
  compact = false,
  heading,
}: {
  isoDate: string;
  initialLocation: PanchangLocation;
  /** Active poojas, names already localised */
  poojas: { slug: string; name: string }[];
  compact?: boolean;
  /** Overrides the "Today's Panchangam" eyebrow (e.g. for another date) */
  heading?: string;
}) {
  const { locale, t, fmt } = useI18n();
  const L = PANCHANG_LABELS[locale];
  const [loc, setLoc] = useState<PanchangLocation>(initialLocation);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<GeoErrorCode | null>(null);

  const p = useMemo(() => getPanchang(isoDate, loc.lat, loc.lng), [isoDate, loc.lat, loc.lng]);
  const n = useMemo(() => localizePanchang(p, locale), [p, locale]);
  const recs = useMemo(() => {
    const names = new Map(poojas.map((x) => [x.slug, x.name]));
    const seen = new Set<string>();
    return recommendPoojas(p)
      .filter((r) => names.has(r.slug) && !seen.has(r.slug) && seen.add(r.slug))
      .map((r) => ({ slug: r.slug, reason: r.reasons[locale], name: names.get(r.slug)! }));
  }, [p, poojas, locale]);

  async function useMyLocation() {
    setLocating(true);
    setGeoError(null);
    try {
      const point = await getBrowserLocation();
      setLoc({ lat: point.lat, lng: point.lng, label: null });
    } catch (e) {
      setGeoError(geoErrorCode(e));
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
            .then((pt) => !cancelled && setLoc({ lat: pt.lat, lng: pt.lng, label: null }))
            .catch(() => undefined);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const ref = p.date;
  const till = (d: Date) => fmt(t.panchang.till, { time: formatTimeOnDayL(d, ref, locale) });

  return (
    <section aria-labelledby="panchang-title" className="card-arch overflow-hidden">
      <div className="bg-linear-to-br from-saffron via-saffron-dark to-vermilion px-5 pt-7 pb-5 text-white sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-heading text-xs tracking-[0.25em] text-sand-deep uppercase">{heading ?? t.panchang.aajKa}</p>
            <h2 id="panchang-title" className="mt-1 text-2xl font-bold text-white">
              {n.vara} · {formatDateL(`${isoDate}T12:00:00+05:30`, locale)}
            </h2>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-sand">
              <MapPin className="h-3.5 w-3.5" aria-hidden /> {loc.label ?? t.panchang.yourLocation}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <ShareCardButton
              tone="onDark"
              fileName={`yagnika-panchangam-${isoDate}.png`}
              path={`/panchangam?date=${isoDate}`}
              card={() =>
                panchangShareCard({
                  iso: isoDate,
                  lat: loc.lat,
                  lng: loc.lng,
                  locale,
                  eyebrow: heading ?? t.panchang.aajKa,
                  dateLabel: formatDayLongL(isoDate, locale),
                  place: loc.label,
                })
              }
            />
            <button
              type="button"
              onClick={useMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 rounded-full border border-white/40 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {locating ? <Spinner className="h-3.5 w-3.5" /> : <LocateFixed className="h-3.5 w-3.5" aria-hidden />}
              {loc.label === null ? t.panchang.refreshLocation : t.panchang.useMyLocation}
            </button>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sunrise className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">{L.sunrise}</p>
            <p className="font-semibold">{formatTimeIST(p.sunrise)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sunset className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">{L.sunset}</p>
            <p className="font-semibold">{formatTimeIST(p.sunset)}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Moon className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">{L.moonRashi}</p>
            <p className="font-semibold">{n.moonRashi}</p>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <Sun className="h-4 w-4 text-sand-deep" aria-hidden />
            <p className="mt-1 text-xs text-sand">{L.sunRashi}</p>
            <p className="font-semibold">{n.sunRashi}</p>
          </div>
        </div>
      </div>

      {geoError && <p className="bg-red-50 px-5 py-2 text-xs text-danger">{t.geo[geoError]}</p>}

      <div className={cn('grid gap-x-8 px-5 py-4 sm:px-6', !compact && 'md:grid-cols-2')}>
        <dl>
          <Row name={`${L.tithi} · ${n.paksha}`} value={n.tithiLabel} ends={till(p.tithi.endsAt)} />
          <Row name={L.nakshatra} value={n.nakshatra} ends={till(p.nakshatra.endsAt)} />
          <Row name={L.yoga} value={n.yoga} ends={till(p.yoga.endsAt)} accent={p.yoga.auspicious ? undefined : 'bad'} />
          <Row name={L.karana} value={n.karana} ends={till(p.karana.endsAt)} />
        </dl>
        <dl>
          <Row name={L.abhijit} value={windowLabel(p.abhijitMuhurat)} accent="good" />
          <Row name={L.brahma} value={windowLabel(p.brahmaMuhurat)} />
          <Row name={L.rahuKaal} value={windowLabel(p.rahuKaal)} accent="bad" />
          <Row name={L.yamaganda} value={windowLabel(p.yamaganda)} accent="bad" />
          {!compact && <Row name={L.gulika} value={windowLabel(p.gulikaKaal)} accent="bad" />}
        </dl>
      </div>

      <div className="border-t border-line bg-sand/50 px-5 py-4 sm:px-6">
        <h3 className="flex items-center gap-2 text-sm font-bold tracking-wider uppercase">
          <Sparkles className="h-4 w-4 text-saffron" aria-hidden /> {t.panchang.recommended}
        </h3>
        {recs.length === 0 ? (
          <p className="mt-2 text-sm text-sandalwood-soft">{t.panchang.noRecommendation}</p>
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
