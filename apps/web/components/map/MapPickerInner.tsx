'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MapPin, Search } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { inIndia, reversePlace, searchPlaces, type Place } from '@/lib/geocode';
import { Alert, Spinner } from '@/components/ui/Feedback';

export interface MapPickerProps {
  /** Current pin (null = none yet) */
  point: { lat: number; lng: number } | null;
  /** The pin moved (drag, tap, search result) */
  onPick: (lat: number, lng: number) => void;
  /** Address details for the current pin (reverse-geocoded once per pin) */
  onPlace?: (place: Place) => void;
  /** Draws a service-radius circle around the pin and fits the map to it */
  radiusKm?: number;
  idPrefix: string;
}

const INDIA_CENTRE: L.LatLngTuple = [21.5, 78.9];

const pinIcon = L.divIcon({
  className: 'yagnika-pin',
  html: `<svg width="34" height="44" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 43c0 0 15-15.3 15-26A15 15 0 0 0 2 17c0 10.7 15 26 15 26z" fill="#EA580C" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="6" fill="#FDE68A"/></svg>`,
  iconSize: [34, 44],
  iconAnchor: [17, 43],
});

/**
 * Leaflet + OpenStreetMap location picker (loaded client-side only, on demand): search by address or
 * pincode (Nominatim), drag the pin or tap the map. Reverse-geocodes each new pin once.
 */
export default function MapPickerInner({ point, onPick, onPlace, radiusKm, idPrefix }: MapPickerProps) {
  const { locale, t, fmt } = useI18n();
  const M = t.map;
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const circleRef = useRef<L.Circle | null>(null);
  const lastRef = useRef<L.LatLngTuple | null>(null);
  const cb = useRef({ onPick, onPlace });
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [place, setPlace] = useState<{ key: string; label: string } | null>(null);

  useEffect(() => {
    cb.current = { onPick, onPlace };
  }, [onPick, onPlace]);

  // The map itself: created once per mount.
  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, {
      center: INDIA_CENTRE,
      zoom: 5,
      minZoom: 4,
      maxBounds: [
        [3, 64],
        [40, 101],
      ],
      maxBoundsViscosity: 0.8,
    });
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    let tileErrors = 0;
    tiles.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors === 3) setNotice(t.map.offline);
    });
    map.on('click', (e: L.LeafletMouseEvent) => {
      if (!inIndia(e.latlng.lat, e.latlng.lng)) return setNotice(t.map.outsideIndia);
      cb.current.onPick(e.latlng.lat, e.latlng.lng);
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      circleRef.current = null;
    };
  }, [t.map.offline, t.map.outsideIndia]);

  // Keep the pin, the view and the place name in step with `point`.
  const lat = point?.lat ?? null;
  const lng = point?.lng ?? null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat === null || lng === null) return;
    lastRef.current = [lat, lng];
    if (!markerRef.current) {
      const m = L.marker([lat, lng], { icon: pinIcon, draggable: true, keyboard: true, title: t.map.hint, autoPan: true }).addTo(map);
      m.on('dragend', () => {
        const p = m.getLatLng();
        if (!inIndia(p.lat, p.lng)) {
          setNotice(t.map.outsideIndia);
          if (lastRef.current) m.setLatLng(lastRef.current);
          return;
        }
        cb.current.onPick(p.lat, p.lng);
      });
      markerRef.current = m;
      map.setView([lat, lng], Math.max(map.getZoom(), 16));
    } else {
      markerRef.current.setLatLng([lat, lng]);
      if (!map.getBounds().pad(-0.15).contains([lat, lng])) map.panTo([lat, lng]);
    }
    let cancelled = false;
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    reversePlace(lat, lng, locale)
      .then((p) => {
        if (cancelled || !p) return;
        setPlace({ key, label: p.label });
        cb.current.onPlace?.(p);
      })
      .catch(() => {
        if (!cancelled) setNotice(t.map.offline);
      });
    return () => {
      cancelled = true;
    };
  }, [lat, lng, locale, t.map.hint, t.map.offline, t.map.outsideIndia]);

  // Service-radius circle (Pandit form).
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!radiusKm || lat === null || lng === null) {
      circleRef.current?.remove();
      circleRef.current = null;
      return;
    }
    if (!circleRef.current) {
      circleRef.current = L.circle([lat, lng], { radius: radiusKm * 1000, color: '#EA580C', weight: 2, fillColor: '#F59E0B', fillOpacity: 0.12 }).addTo(map);
    } else {
      circleRef.current.setLatLng([lat, lng]);
      circleRef.current.setRadius(radiusKm * 1000);
    }
    map.fitBounds(circleRef.current.getBounds(), { padding: [16, 16] });
  }, [radiusKm, lat, lng]);

  async function search(e: FormEvent) {
    e.preventDefault();
    if (!query.trim() || searching) return;
    setSearching(true);
    setNotice(null);
    try {
      setResults(await searchPlaces(query, locale));
    } catch {
      setResults(null);
      setNotice(M.offline);
    } finally {
      setSearching(false);
    }
  }

  function choose(p: Place) {
    setResults(null);
    mapRef.current?.setView([p.lat, p.lng], radiusKm ? mapRef.current.getZoom() : 17);
    onPick(p.lat, p.lng);
  }

  const shownPlace = place && lat !== null && lng !== null && place.key === `${lat.toFixed(4)},${lng.toFixed(4)}` ? place.label : null;

  return (
    <div className="space-y-3">
      <form onSubmit={search} className="flex gap-2" role="search">
        <div className="relative min-w-0 flex-1">
          <label htmlFor={`${idPrefix}-q`} className="sr-only">
            {M.searchLabel}
          </label>
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            id={`${idPrefix}-q`}
            type="search"
            className="input pl-10"
            placeholder={M.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
            enterKeyHint="search"
          />
        </div>
        <button type="submit" className="btn-outline shrink-0" disabled={searching || !query.trim()}>
          {searching ? <Spinner label={M.searching} /> : M.search}
        </button>
      </form>
      {results && (
        <ul aria-label={M.results} className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
          {results.length === 0 && <li className="px-3 py-2.5 text-sm text-muted">{M.noResults}</li>}
          {results.map((p) => (
            <li key={`${p.lat},${p.lng}`}>
              <button type="button" className="flex w-full items-start gap-2 px-3 py-2.5 text-left text-sm hover:bg-sand/60 focus-visible:bg-sand/60" onClick={() => choose(p)}>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-saffron" aria-hidden />
                <span className="min-w-0 text-sandalwood">{p.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        ref={box}
        role="application"
        aria-label={M.mapLabel}
        className="h-72 w-full overflow-hidden rounded-2xl border border-line bg-sand/60 sm:h-80 [&_.leaflet-control-attribution]:text-[10px]"
      />
      <p className="text-xs text-muted">{radiusKm ? fmt(M.radiusLabel, { n: radiusKm }) + ' · ' : ''}{M.hint}</p>
      {shownPlace && <p className="text-sm text-sandalwood">{fmt(M.near, { place: shownPlace })}</p>}
      {notice && <Alert tone="warning">{notice}</Alert>}
    </div>
  );
}
