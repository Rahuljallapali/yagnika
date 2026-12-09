'use client';

import { useEffect, useRef, useState } from 'react';
import { LocateFixed, RefreshCw } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useI18n } from '@/lib/i18n/client';
import { timeAgoL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

/** Minimum gap between points we send (the server also throttles to 4 s). */
const SEND_EVERY_MS = 10_000;
/** Re-send the last fix this often even when the phone hasn't moved (keeps "updated" fresh). */
const HEARTBEAT_MS = 20_000;

type Problem = 'denied' | 'unavailable' | 'unsupported' | 'send' | null;
type Fix = { lat: number; lng: number; accuracy: number | null; heading: number | null; speed: number | null };

/**
 * While the Pandit is "On the way": watches GPS (high accuracy) while this page is open and posts
 * the position to update_my_live_location() at most every ~10 s. Keeps the screen awake where the
 * Screen Wake Lock API exists. Stops on unmount (status change or leaving the page).
 */
export function ShareLocation({ bookingId, onStopped }: { bookingId: string; onStopped?: () => void }) {
  const { t, fmt, locale } = useI18n();
  const L = t.live;
  const [problem, setProblem] = useState<Problem>(null);
  const [lastSent, setLastSent] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [attempt, setAttempt] = useState(0);
  const fix = useRef<Fix | null>(null);
  const sentAt = useRef(0);
  const sending = useRef(false);
  const stopped = useRef(onStopped);

  useEffect(() => {
    stopped.current = onStopped;
  }, [onStopped]);

  useEffect(() => {
    const geo = typeof navigator !== 'undefined' ? navigator.geolocation : undefined;
    let cancelled = false;
    const supabase = createClient();

    async function send(force = false) {
      const f = fix.current;
      if (!f || sending.current || cancelled) return;
      if (!force && Date.now() - sentAt.current < SEND_EVERY_MS) return;
      sending.current = true;
      const { error } = await supabase.rpc('update_my_live_location', {
        p_booking_id: bookingId,
        p_lat: f.lat,
        p_lng: f.lng,
        p_accuracy: f.accuracy,
        p_heading: f.heading,
        p_speed: f.speed,
      });
      sending.current = false;
      if (cancelled) return;
      if (error) {
        // The booking left "On the way" (pooja started / released) — sharing is over.
        if (/LOCATION_NOT_ALLOWED|FORBIDDEN/.test(error.message ?? '')) {
          cancelled = true;
          stopped.current?.();
          return;
        }
        setProblem('send');
        return;
      }
      sentAt.current = Date.now();
      setLastSent(sentAt.current);
      setProblem((p) => (p === 'send' ? null : p));
    }

    if (!geo) {
      queueMicrotask(() => !cancelled && setProblem('unsupported'));
      return () => {
        cancelled = true;
      };
    }
    const watch = geo.watchPosition(
      (pos) => {
        fix.current = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : null,
          heading: pos.coords.heading != null && Number.isFinite(pos.coords.heading) ? pos.coords.heading : null,
          speed: pos.coords.speed != null && Number.isFinite(pos.coords.speed) ? pos.coords.speed : null,
        };
        setProblem((p) => (p === 'denied' || p === 'unavailable' ? null : p));
        void send(sentAt.current === 0);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) setProblem('denied');
        else if (err.code === err.POSITION_UNAVAILABLE) setProblem('unavailable');
        // TIMEOUT: keep watching — the next fix will come through.
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 30_000 },
    );
    const heartbeat = window.setInterval(() => void send(Date.now() - sentAt.current >= HEARTBEAT_MS), SEND_EVERY_MS);
    const tick = window.setInterval(() => setNow(Date.now()), 1_000);

    // Keep the screen on while travelling, where supported; re-acquire when the tab comes back.
    let lock: WakeLockSentinel | null = null;
    const acquire = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') lock = await navigator.wakeLock.request('screen');
      } catch {
        lock = null;
      }
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
        void send(true);
      }
    };
    void acquire();
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      geo.clearWatch(watch);
      window.clearInterval(heartbeat);
      window.clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [bookingId, attempt]);

  const ago = lastSent ? (now - lastSent < 60_000 ? fmt(L.secondsAgo, { n: Math.max(0, Math.round((now - lastSent) / 1000)) }) : timeAgoL(new Date(lastSent), locale)) : null;
  const message = problem === 'denied' ? L.denied : problem === 'unavailable' ? L.unavailable : problem === 'unsupported' ? L.unsupported : problem === 'send' ? L.sendFailed : null;

  return (
    <section
      aria-live="polite"
      data-testid="share-location"
      className={cn('rounded-2xl border p-4', message && problem !== 'send' ? 'border-danger/30 bg-red-50/60' : 'border-success/30 bg-green-50/70')}
    >
      <div className="flex items-start gap-3">
        <span className="relative mt-1 flex h-3 w-3 shrink-0" aria-hidden>
          {!message && <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-success opacity-60" />}
          <span className={cn('relative inline-flex h-3 w-3 rounded-full', message && problem !== 'send' ? 'bg-danger' : 'bg-success')} />
        </span>
        <div className="min-w-0 flex-1 text-sm">
          <p className="flex items-center gap-1.5 font-bold text-sandalwood">
            <LocateFixed className="h-4 w-4 text-success" aria-hidden /> {L.sharingTitle}
          </p>
          <p className="mt-0.5 text-sandalwood-soft">{L.sharingText}</p>
          <p className="mt-1 text-xs text-muted">{ago ? fmt(L.lastSent, { ago }) : L.starting}</p>
          {message && <p className={cn('mt-2 font-medium', problem === 'send' ? 'text-saffron-dark' : 'text-danger')}>{message}</p>}
          {(problem === 'denied' || problem === 'unavailable') && (
            <button type="button" className="btn-outline btn-sm mt-2" onClick={() => setAttempt((a) => a + 1)}>
              <RefreshCw className="h-4 w-4" aria-hidden /> {L.retry}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
