'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Navigation } from 'lucide-react';
import { etaMinutes, type BookingLiveLocation } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { timeAgoL } from '@/lib/i18n/format';
import { initials as initialsOf } from '@/lib/utils';
import { Spinner } from '@/components/ui/Feedback';

const LiveMapInner = dynamic(() => import('./LiveMapInner'), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 items-center justify-center rounded-xl border border-line bg-sand/50 sm:h-80">
      <Spinner />
    </div>
  ),
});

const POLL_MS = 30_000;
const STALE_MS = 2 * 60_000;

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/**
 * "Panditji is on the way": the Pandit's live position (Supabase Realtime on booking_live_locations,
 * plus a 30 s poll as a fallback) on a map with the devotee's own pin. Read-only; used by the devotee
 * tracker and the admin booking page while the booking is PRIEST_EN_ROUTE.
 */
export function LiveTrackMap({ bookingId, panditName, avatarUrl }: { bookingId: string; panditName: string; avatarUrl: string | null }) {
  const { t, fmt, locale } = useI18n();
  const L = t.live;
  const [loc, setLoc] = useState<BookingLiveLocation | null>(null);
  const [dest, setDest] = useState<{ lat: number; lng: number } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const supabase = createClient();
    let live = true;
    const load = () =>
      supabase
        .from('booking_live_locations')
        .select('*')
        .eq('booking_id', bookingId)
        .maybeSingle()
        .then(({ data }) => {
          if (live) setLoc((data as BookingLiveLocation | null) ?? null);
        });
    void load();
    supabase
      .from('booking_private')
      .select('lat, lng')
      .eq('booking_id', bookingId)
      .maybeSingle()
      .then(({ data }) => {
        const d = data as { lat: number | null; lng: number | null } | null;
        if (live && d?.lat != null && d?.lng != null && (d.lat !== 0 || d.lng !== 0)) setDest({ lat: d.lat, lng: d.lng });
      });
    const channel = supabase
      .channel(`live-location:${bookingId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'booking_live_locations', filter: `booking_id=eq.${bookingId}` }, (payload) => {
        if (!live) return;
        if (payload.eventType === 'DELETE') setLoc(null);
        else setLoc(payload.new as BookingLiveLocation);
      })
      .subscribe();
    const poll = window.setInterval(() => void load(), POLL_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => {
      live = false;
      window.clearInterval(poll);
      window.clearInterval(tick);
      void supabase.removeChannel(channel);
    };
  }, [bookingId]);

  if (!loc) {
    return (
      <section className="card flex items-start gap-3 px-5 py-4 text-sm" aria-live="polite" data-testid="live-waiting">
        <Navigation className="mt-0.5 h-5 w-5 shrink-0 text-saffron" aria-hidden />
        <div>
          <p className="font-bold text-sandalwood">{L.mapTitle}</p>
          <p className="mt-0.5 text-sandalwood-soft">{L.waiting}</p>
        </div>
      </section>
    );
  }

  const age = Math.max(0, now - new Date(loc.updated_at).getTime());
  const ago = age < 60_000 ? fmt(L.secondsAgo, { n: Math.round(age / 1000) }) : timeAgoL(loc.updated_at, locale);
  const distance = dest ? km({ lat: loc.lat, lng: loc.lng }, dest) : null;
  const eta = distance != null ? etaMinutes(distance) : null;

  return (
    <section className="card px-4 py-4 sm:px-5" aria-labelledby="live-h" data-testid="live-section">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="live-h" className="flex items-center gap-2 text-base font-bold">
          <span className="relative flex h-2.5 w-2.5" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-success" />
          </span>
          {L.mapTitle}
        </h2>
        <p className="text-sm font-semibold text-saffron-dark" aria-live="polite" data-testid="live-eta">
          {distance != null && eta != null ? (distance < 0.15 ? L.arrivingNow : fmt(L.away, { km: distance < 10 ? distance.toFixed(1) : Math.round(distance), min: eta })) : null}
        </p>
      </div>
      <LiveMapInner
        pandit={{ lat: loc.lat, lng: loc.lng, heading: loc.heading }}
        dest={dest}
        avatarUrl={avatarUrl}
        initials={initialsOf(panditName)}
        label={`${L.pandit}: ${panditName}`}
      />
      <p className="mt-2 text-xs text-muted" data-testid="live-updated">
        {fmt(L.updated, { ago })}
      </p>
      {age > STALE_MS && <p className="mt-1 text-xs text-saffron-dark">{L.stale}</p>}
    </section>
  );
}
