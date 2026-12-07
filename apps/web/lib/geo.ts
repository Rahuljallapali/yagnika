'use client';

import { useCallback, useState } from 'react';

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

/** Translatable failure reasons (see `geo.*` in the dictionaries). */
export type GeoErrorCode = 'denied' | 'unavailable' | 'timeout' | 'unsupported' | 'failed';

export class GeoError extends Error {
  constructor(public code: GeoErrorCode) {
    super(code);
  }
}

export type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ok'; point: GeoPoint }
  | { status: 'error'; code: GeoErrorCode };

function codeFor(err: GeolocationPositionError): GeoErrorCode {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return 'denied';
    case err.POSITION_UNAVAILABLE:
      return 'unavailable';
    case err.TIMEOUT:
      return 'timeout';
    default:
      return 'failed';
  }
}

export const geoErrorCode = (e: unknown): GeoErrorCode => (e instanceof GeoError ? e.code : 'failed');

/** Promise wrapper around the browser Geolocation API. Rejects with a GeoError. */
export function getBrowserLocation(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new GeoError('unsupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(new GeoError(codeFor(err))),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  });
}

export function useGeolocation() {
  const [state, setState] = useState<GeoState>({ status: 'idle' });
  const locate = useCallback(async (): Promise<GeoPoint | null> => {
    setState({ status: 'locating' });
    try {
      const point = await getBrowserLocation();
      setState({ status: 'ok', point });
      return point;
    } catch (e) {
      setState({ status: 'error', code: geoErrorCode(e) });
      return null;
    }
  }, []);
  return { state, locate };
}
