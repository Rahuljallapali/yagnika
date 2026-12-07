'use client';

import { useCallback, useState } from 'react';

export interface GeoPoint {
  lat: number;
  lng: number;
  accuracy?: number;
}

export type GeoState =
  | { status: 'idle' }
  | { status: 'locating' }
  | { status: 'ok'; point: GeoPoint }
  | { status: 'error'; message: string };

function geoErrorMessage(err: GeolocationPositionError): string {
  switch (err.code) {
    case err.PERMISSION_DENIED:
      return 'Location permission was denied. Allow location access in your browser settings to continue.';
    case err.POSITION_UNAVAILABLE:
      return 'Your location is unavailable right now. Please try again.';
    case err.TIMEOUT:
      return 'Locating took too long. Please try again.';
    default:
      return 'Could not read your location.';
  }
}

/** Promise wrapper around the browser Geolocation API. */
export function getBrowserLocation(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('This browser does not support location. Please use a recent browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
      (err) => reject(new Error(geoErrorMessage(err))),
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
      setState({ status: 'error', message: e instanceof Error ? e.message : 'Could not read your location.' });
      return null;
    }
  }, []);
  return { state, locate };
}
