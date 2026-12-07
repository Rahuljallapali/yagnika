import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

export interface Coords {
  lat: number;
  lng: number;
}

export type LocationStatus = 'idle' | 'loading' | 'granted' | 'denied' | 'error';

let cached: { coords: Coords; place: string | null; at: number } | null = null;
const CACHE_MS = 10 * 60 * 1000;

/** Asks for foreground permission and returns a fresh-ish fix (last known first, then GPS). */
export async function getDeviceCoords(opts: { precise?: boolean } = {}): Promise<Coords> {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new Error('LOCATION_DENIED');
  if (!opts.precise) {
    const last = await Location.getLastKnownPositionAsync({ maxAge: CACHE_MS, requiredAccuracy: 1000 });
    if (last) return { lat: last.coords.latitude, lng: last.coords.longitude };
  }
  const pos = await Location.getCurrentPositionAsync({
    accuracy: opts.precise ? Location.Accuracy.High : Location.Accuracy.Balanced,
  });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export interface GeocodedAddress {
  addressLine: string;
  locality: string;
  city: string;
  pincode: string;
}

/** Reverse geocodes a point into the fields the address form needs. */
export async function reverseGeocode(c: Coords): Promise<GeocodedAddress | null> {
  const results = await Location.reverseGeocodeAsync({ latitude: c.lat, longitude: c.lng });
  const r = results[0];
  if (!r) return null;
  const line = [r.streetNumber, r.street ?? r.name].filter(Boolean).join(', ');
  return {
    addressLine: line,
    locality: r.district ?? r.subregion ?? r.name ?? '',
    city: r.city ?? r.subregion ?? r.region ?? '',
    pincode: (r.postalCode ?? '').replace(/\D/g, '').slice(0, 6),
  };
}

/**
 * Device location for display purposes (Panchang, nearby lists). Shares one cached fix across
 * screens; `coords` stays null when permission is denied so callers can fall back.
 */
export function useDeviceLocation(autoRequest = true) {
  const [coords, setCoords] = useState<Coords | null>(cached?.coords ?? null);
  const [place, setPlace] = useState<string | null>(cached?.place ?? null);
  const [status, setStatus] = useState<LocationStatus>(cached ? 'granted' : 'idle');

  const request = useCallback(async (force = false) => {
    if (!force && cached && Date.now() - cached.at < CACHE_MS) {
      setCoords(cached.coords);
      setPlace(cached.place);
      setStatus('granted');
      return cached.coords;
    }
    setStatus('loading');
    try {
      const c = await getDeviceCoords();
      let label: string | null = null;
      try {
        const g = await reverseGeocode(c);
        label = g ? [g.locality, g.city].filter(Boolean).join(', ') || null : null;
      } catch {
        label = null;
      }
      cached = { coords: c, place: label, at: Date.now() };
      setCoords(c);
      setPlace(label);
      setStatus('granted');
      return c;
    } catch (e) {
      setStatus(e instanceof Error && e.message === 'LOCATION_DENIED' ? 'denied' : 'error');
      return null;
    }
  }, []);

  useEffect(() => {
    if (autoRequest) void request();
  }, [autoRequest, request]);

  return { coords, place, status, request };
}
