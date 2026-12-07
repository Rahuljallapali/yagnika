import 'server-only';
import { headers } from 'next/headers';

export interface DefaultLocation {
  lat: number;
  lng: number;
  label: string;
}

/** New Delhi — the Panchang engine's reference default. */
const FALLBACK = { lat: 28.6139, lng: 77.209 };

/**
 * Best-effort server-side location for the Panchang: uses the edge geo headers that common
 * hosts add (Vercel, Cloudflare) and falls back to New Delhi. The client refines it with
 * browser geolocation.
 */
export async function defaultLocation(fallbackLabel: string): Promise<DefaultLocation> {
  const h = await headers();
  const lat = Number(h.get('x-vercel-ip-latitude') ?? h.get('cf-iplatitude'));
  const lng = Number(h.get('x-vercel-ip-longitude') ?? h.get('cf-iplongitude'));
  const country = h.get('x-vercel-ip-country') ?? h.get('cf-ipcountry');
  const cityRaw = h.get('x-vercel-ip-city') ?? h.get('cf-ipcity');
  if (Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0 && (!country || country === 'IN')) {
    let city = fallbackLabel;
    if (cityRaw) {
      try {
        city = decodeURIComponent(cityRaw);
      } catch {
        city = cityRaw;
      }
    }
    return { lat, lng, label: city };
  }
  return { ...FALLBACK, label: fallbackLabel };
}
