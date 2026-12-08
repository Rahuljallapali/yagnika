/**
 * OpenStreetMap Nominatim geocoding, called straight from the phone (queries are never sent to or
 * stored by Yagnika). Follows the usage policy (https://operations.osmfoundation.org/policies/nominatim/):
 * searches only on an explicit submit, at most one request per second (requests are queued), results
 * cached in memory, an identifying User-Agent / Referer, no bulk use.
 */
import type { Locale } from '@yagnika/shared';

import { env } from './env';

const BASE = 'https://nominatim.openstreetmap.org';

/**
 * Identifies the app to OpenStreetMap services: the configured website (EXPO_PUBLIC_SITE_URL) when
 * set, otherwise a neutral app identifier — never a domain we don't own. The map page is loaded with
 * this as its base URL so tiles carry a Referer (OSM's tile policy asks for one); without a site URL
 * that is the project's own Supabase origin.
 */
export const OSM_REFERER = `${env.siteUrl || env.supabaseUrl || 'http://localhost'}/`;
const USER_AGENT = env.siteUrl ? `YagnikaMobile/1.0 (+${env.siteUrl})` : 'YagnikaMobile/1.0';
const REFERER_HEADER: Record<string, string> = env.siteUrl ? { Referer: OSM_REFERER } : {};

/** Rough bounding box of India (incl. islands) — pins outside it are rejected. */
export const INDIA_BOUNDS = { south: 6.4, north: 37.6, west: 68.0, east: 97.6 } as const;
export const inIndia = (lat: number, lng: number) =>
  lat >= INDIA_BOUNDS.south && lat <= INDIA_BOUNDS.north && lng >= INDIA_BOUNDS.west && lng <= INDIA_BOUNDS.east;

export interface Place {
  lat: number;
  lng: number;
  /** Full place name as Nominatim reports it */
  label: string;
  /** House number + road, when known */
  street: string | null;
  locality: string | null;
  city: string | null;
  pincode: string | null;
}

interface NominatimAddress {
  house_number?: string;
  road?: string;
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
  const locality =
    a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? a.hamlet ?? (a.village && a.village !== city ? a.village : null) ?? null;
  const pin = (a.postcode ?? '').replace(/\s/g, '');
  const street = [a.house_number, a.road].filter(Boolean).join(', ') || null;
  return { lat: Number(r.lat), lng: Number(r.lon), label: r.display_name, street, locality, city, pincode: /^[1-9]\d{5}$/.test(pin) ? pin : null };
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
function cachedRequest<T>(key: string, task: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit) return hit as Promise<T>;
  const p = throttled(task);
  cache.set(key, p);
  p.catch(() => cache.delete(key)); // failures are not cached
  return p;
}

async function getJson<T>(url: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': USER_AGENT, ...REFERER_HEADER },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`GEOCODE_HTTP_${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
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
  return cachedRequest(`s|${locale}|${q.toLowerCase()}`, async () => {
    const rows = await getJson<NominatimResult[]>(`${BASE}/search?${params.toString()}`);
    return rows.map(toPlace).filter((p) => inIndia(p.lat, p.lng));
  });
}

/** Nearest address for a point (null when nothing is found). Rounded to ~10 m for caching. */
export function reversePlace(lat: number, lng: number, locale: Locale): Promise<Place | null> {
  const la = lat.toFixed(4);
  const lo = lng.toFixed(4);
  const params = new URLSearchParams({ format: 'jsonv2', lat: la, lon: lo, zoom: '18', addressdetails: '1', 'accept-language': locale });
  return cachedRequest(`r|${locale}|${la},${lo}`, async () => {
    const r = await getJson<NominatimResult & { error?: string }>(`${BASE}/reverse?${params.toString()}`);
    if (!r || r.error || !r.lat) return null;
    return { ...toPlace(r), lat, lng };
  });
}
