'use client';

import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef, useState } from 'react';
import { useI18n } from '@/lib/i18n/client';

export interface LiveMapInnerProps {
  pandit: { lat: number; lng: number; heading: number | null };
  dest: { lat: number; lng: number } | null;
  /** Photo URL or null (initials are shown instead) */
  avatarUrl: string | null;
  initials: string;
  label: string;
}

const destIcon = L.divIcon({
  className: 'yagnika-pin',
  html: `<svg width="30" height="40" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 43c0 0 15-15.3 15-26A15 15 0 0 0 2 17c0 10.7 15 26 15 26z" fill="#991B1B" stroke="#fff" stroke-width="2.5"/><circle cx="17" cy="17" r="6" fill="#FDE68A"/></svg>`,
  iconSize: [30, 40],
  iconAnchor: [15, 39],
});

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function panditIcon(avatarUrl: string | null, initials: string, heading: number | null) {
  const face = avatarUrl
    ? `<img src="${esc(avatarUrl)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:9999px" />`
    : `<span style="display:flex;width:100%;height:100%;align-items:center;justify-content:center;border-radius:9999px;background:linear-gradient(135deg,#EA580C,#991B1B);color:#fff;font:700 15px/1 system-ui">${esc(initials)}</span>`;
  const arrow =
    heading != null
      ? `<span style="position:absolute;left:50%;top:50%;width:0;height:0;transform:translate(-50%,-50%) rotate(${Math.round(heading)}deg) translateY(-31px);border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:11px solid #EA580C"></span>`
      : '';
  return L.divIcon({
    className: 'yagnika-live-pandit',
    html: `<span style="position:relative;display:block;width:46px;height:46px"><span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(234,88,12,.25);animation:yg-live-pulse 2s ease-out infinite"></span><span style="position:absolute;inset:0;border-radius:9999px;border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);overflow:hidden;background:#fff">${face}</span>${arrow}</span>`,
    iconSize: [46, 46],
    iconAnchor: [23, 23],
  });
}

/** Leaflet map: the Pandit's live marker (animated between points), the devotee's pin and a line. */
export default function LiveMapInner({ pandit, dest, avatarUrl, initials, label }: LiveMapInnerProps) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const lineRef = useRef<L.Polyline | null>(null);
  const destRef = useRef<L.Marker | null>(null);
  const animRef = useRef<number | null>(null);
  const fitted = useRef(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    if (!box.current) return;
    const map = L.map(box.current, { center: [pandit.lat, pandit.lng], zoom: 15, zoomControl: true, attributionControl: true });
    const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
    }).addTo(map);
    let errors = 0;
    tiles.on('tileerror', () => {
      errors += 1;
      if (errors === 3) setOffline(true);
    });
    mapRef.current = map;
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
      lineRef.current = null;
      destRef.current = null;
      fitted.current = false;
    };
    // created once; later points move the marker
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // devotee's pin
  const dLat = dest?.lat ?? null;
  const dLng = dest?.lng ?? null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map || dLat === null || dLng === null) return;
    if (!destRef.current) destRef.current = L.marker([dLat, dLng], { icon: destIcon, title: t.live.you, keyboard: false }).addTo(map);
    else destRef.current.setLatLng([dLat, dLng]);
  }, [dLat, dLng, t.live.you]);

  // the Pandit's marker: glide to each new point
  const { lat, lng, heading } = pandit;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const icon = panditIcon(avatarUrl, initials, heading);
    const to = L.latLng(lat, lng);
    // latest point, for assistive tech / automated checks
    if (box.current) {
      box.current.dataset.lat = lat.toFixed(6);
      box.current.dataset.lng = lng.toFixed(6);
    }
    if (!markerRef.current) {
      markerRef.current = L.marker(to, { icon, title: label, keyboard: false, zIndexOffset: 1000 }).addTo(map);
    } else {
      markerRef.current.setIcon(icon);
      const from = markerRef.current.getLatLng();
      if (animRef.current) cancelAnimationFrame(animRef.current);
      const start = performance.now();
      const dur = 1200;
      const step = (now: number) => {
        const k = Math.min(1, (now - start) / dur);
        const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
        const p = L.latLng(from.lat + (to.lat - from.lat) * e, from.lng + (to.lng - from.lng) * e);
        markerRef.current?.setLatLng(p);
        if (lineRef.current && dLat !== null && dLng !== null) lineRef.current.setLatLngs([p, [dLat, dLng]]);
        if (k < 1) animRef.current = requestAnimationFrame(step);
      };
      animRef.current = requestAnimationFrame(step);
    }
    if (dLat !== null && dLng !== null) {
      if (!lineRef.current) lineRef.current = L.polyline([to, [dLat, dLng]], { color: '#EA580C', weight: 4, opacity: 0.8, dashArray: '8 8' }).addTo(map);
      if (!fitted.current) {
        map.fitBounds(L.latLngBounds([to, [dLat, dLng]]), { padding: [48, 48], maxZoom: 16 });
        fitted.current = true;
      } else if (!map.getBounds().pad(-0.1).contains(to)) {
        map.panTo(to);
      }
    } else if (!fitted.current) {
      map.setView(to, 15);
      fitted.current = true;
    }
  }, [lat, lng, heading, avatarUrl, initials, label, dLat, dLng]);

  return (
    <div className="relative">
      <style>{'@keyframes yg-live-pulse{0%{transform:scale(.8);opacity:.9}100%{transform:scale(1.8);opacity:0}}'}</style>
      <div ref={box} role="img" aria-label={t.live.mapLabel} className="h-72 w-full overflow-hidden rounded-xl border border-line sm:h-80" data-testid="live-map" />
      {offline && <p className="mt-2 text-xs text-muted">{t.map.offline}</p>}
    </div>
  );
}
