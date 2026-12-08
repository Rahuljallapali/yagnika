'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { BadgeCheck, LocateFixed, Map as MapIcon } from 'lucide-react';
import { useI18n } from '@/lib/i18n/client';
import { useGeolocation } from '@/lib/geo';
import { inIndia, type Place } from '@/lib/geocode';
import { Spinner } from '@/components/ui/Feedback';
import type { MapPickerProps } from './MapPickerInner';

// Leaflet touches `window`: load it in the browser only, and only when the map is opened.
const MapPicker = dynamic<MapPickerProps>(() => import('./MapPickerInner'), {
  ssr: false,
  loading: () => <MapLoading />,
});

function MapLoading() {
  const { t } = useI18n();
  return (
    <div className="flex h-72 w-full items-center justify-center rounded-2xl border border-line bg-sand/60 text-sm text-muted sm:h-80">
      <Spinner label={t.map.loading} />
    </div>
  );
}

/** Fields an address form lets the map suggest. Only empty ones are filled. */
export interface PlaceSuggestion {
  locality?: string;
  city?: string;
  pincode?: string;
}

/**
 * A location pin: "Use my current location" (GPS) or "Find on map" (search an address / pincode,
 * drag the pin, tap the map). Optionally shows a service-radius circle.
 */
export function LocationField({
  idPrefix,
  title,
  lat,
  lng,
  onChange,
  onPlace,
  radiusKm,
  required,
  emptyHint,
  openInitially = false,
}: {
  idPrefix: string;
  title: React.ReactNode;
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
  /** Reverse-geocoded details of the pin — callers fill only fields the user left empty */
  onPlace?: (s: PlaceSuggestion) => void;
  radiusKm?: number;
  required?: boolean;
  /** Shown while no pin is set */
  emptyHint: string;
  openInitially?: boolean;
}) {
  const { t, fmt } = useI18n();
  const geo = useGeolocation();
  const [open, setOpen] = useState(openInitially);
  const [outside, setOutside] = useState(false);
  const has = lat !== null && lng !== null;

  async function gps() {
    const pt = await geo.locate();
    if (!pt) return;
    if (!inIndia(pt.lat, pt.lng)) return setOutside(true);
    setOutside(false);
    onChange(pt.lat, pt.lng);
  }

  const place = (p: Place) => onPlace?.({ locality: p.locality ?? undefined, city: p.city ?? undefined, pincode: p.pincode ?? undefined });

  return (
    <div className="surface space-y-3 p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold text-sandalwood">{title}</p>
          {has ? (
            <p className="inline-flex items-center gap-1 text-success">
              <BadgeCheck className="h-4 w-4" aria-hidden /> {fmt(t.address.pinned, { lat: lat!.toFixed(5), lng: lng!.toFixed(5) })}
            </p>
          ) : (
            <p className={required ? 'font-medium text-saffron-dark' : 'text-muted'}>{emptyHint}</p>
          )}
          {geo.state.status === 'error' && <p className="mt-1 text-danger">{t.geo[geo.state.code]}</p>}
          {outside && <p className="mt-1 text-danger">{t.map.outsideIndia}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-outline btn-sm" onClick={gps} disabled={geo.state.status === 'locating'}>
            {geo.state.status === 'locating' ? <Spinner /> : <LocateFixed className="h-4 w-4" aria-hidden />}
            {has ? t.address.repin : t.address.useLocation}
          </button>
          <button type="button" className="btn-outline btn-sm" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-controls={`${idPrefix}-map`}>
            <MapIcon className="h-4 w-4" aria-hidden /> {open ? t.map.hide : t.map.pick}
          </button>
        </div>
      </div>
      {open && (
        <div id={`${idPrefix}-map`}>
          <MapPicker idPrefix={idPrefix} point={has ? { lat: lat!, lng: lng! } : null} onPick={(a, b) => onChange(a, b)} onPlace={place} radiusKm={radiusKm} />
        </div>
      )}
    </div>
  );
}

/** Merge a map suggestion into an address draft without overwriting anything the user typed. */
export function fillEmpty<T extends { locality: string; city: string; pincode: string }>(draft: T, s: PlaceSuggestion): T {
  return {
    ...draft,
    locality: draft.locality.trim() ? draft.locality : (s.locality ?? draft.locality),
    city: draft.city.trim() ? draft.city : (s.city ?? draft.city),
    pincode: draft.pincode.trim() ? draft.pincode : (s.pincode ?? draft.pincode),
  };
}
