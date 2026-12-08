'use client';

/**
 * OpenStreetMap Nominatim geocoding, straight from the browser (queries are never sent to or stored
 * by Yagnika). Follows the usage policy: searches only on explicit submit, at most one request per
 * second (requests are queued), results cached in memory, no bulk use.
 * https://operations.osmfoundation.org/policies/nominatim/
 */
import type { Locale } from '@yagnika/shared';

const BASE = 'https://nominatim.openstreetmap.org';

/** Rough bounding box of India (incl. islands) — pins outside it are rejected. */
export const INDIA_BOUNDS = { south: 6.4, north: 37.6, west: 68.0, east: 97.6 } as const;
export const inIndia = (lat: number, lng: number) =>
  lat >= INDIA_BOUNDS.south && lat <= INDIA_BOUNDS.north && lng >= INDIA_BOUNDS.west && lng <= INDIA_BOUNDS.east;

export interface Place {
  lat: number;
  lng: number;
  /** Full place name as Nominatim reports it */
  label: string;
  locality: string | null;
  city: string | null;
  pincode: string | null;
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  city_district?: string;
  village?: string;
  hamlet?: string;
  town?: string;
  city?: string;
  municipality?: string;
  county?: string;
  state_district?: string;
  postcode?: string;
}
interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: NominatimAddress;
}

function toPlace(r: NominatimResult): Place {
  const a = r.address ?? {};
  const city = a.city ?? a.town ?? a.municipality ?? a.village ?? a.county ?? a.state_district ?? null;
  const locality = a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? a.hamlet ?? (a.village && a.village !== city ? a.village : null) ?? null;
  const pin = (a.postcode ?? '').replace(/\s/g, '');
  return { lat: Number(r.lat), lng: Number(r.lon), label: r.display_name, locality, city, pincode: /^[1-9]\d{5}$/.test(pin) ? pin : null };
}

// One request per second, in order.
let queue: Promise<unknown> = Promise.resolve();
let lastAt = 0;
function throttled<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastAt + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastAt = Date.now();
    return task();
  });
  queue = run.catch(() => undefined);
  return run;
}

const cache = new Map<string, Promise<unknown>>();
function cached<T>(key: string, task: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const p = throttled(task);
  cache.set(key, p);
  p.catch(() => cache.delete(key)); // failures are not cached
  return p;
}

async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Accept: 'application/json' }, referrerPolicy: 'strict-origin-when-cross-origin' });
  if (!res.ok) throw new Error(`Geocoding failed (${res.status})`);
  return (await res.json()) as T;
}

/** Address / landmark / 6-digit pincode search within India (up to 5 results). */
export function searchPlaces(query: string, locale: Locale): Promise<Place[]> {
  const q = query.trim().replace(/\s+/g, ' ').slice(0, 200);
  if (!q) return Promise.resolve([]);
  const params = new URLSearchParams({ format: 'jsonv2', countrycodes: 'in', addressdetails: '1', limit: '5', 'accept-language': locale });
  if (/^[1-9]\d{5}$/.test(q)) {
    params.set('postalcode', q);
    params.set('country', 'India');
  } else params.set('q', q);
  return cached(`s|${locale}|${q.toLowerCase()}`, async () => {
    const rows = await getJson<NominatimResult[]>(`${BASE}/search?${params}`);
    return rows.map(toPlace).filter((p) => inIndia(p.lat, p.lng));
  });
}

/** Nearest address for a point (null when nothing is found). Rounded to ~10 m for caching. */
export function reversePlace(lat: number, lng: number, locale: Locale): Promise<Place | null> {
  const la = lat.toFixed(4);
  const lo = lng.toFixed(4);
  const params = new URLSearchParams({ format: 'jsonv2', lat: la, lon: lo, zoom: '18', addressdetails: '1', 'accept-language': locale });
  return cached(`r|${locale}|${la},${lo}`, async () => {
    const r = await getJson<NominatimResult & { error?: string }>(`${BASE}/reverse?${params}`);
    if (!r || r.error || !r.lat) return null;
    return { ...toPlace(r), lat, lng };
  });
}
