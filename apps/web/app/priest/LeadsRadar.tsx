'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, Clock, MapPin, Navigation, PackageCheck, Radar, ShoppingBasket, Star, X } from 'lucide-react';
import {
  formatDateIST,
  formatDateTimeIST,
  formatDuration,
  formatINR,
  friendlyError,
  timeAgo,
  type Lead,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { LiveDot } from '@/components/brand/Diya';
import { PoojaArt } from '@/components/brand/PoojaArt';
import { SectionHeading } from '@/components/brand/Ornament';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';

interface PriestSummary {
  id: string;
  full_name: string;
  is_available: boolean;
  service_radius_km: number;
  base_city: string;
}

/** Deterministic bearing for a lead (exact devotee location is private; only distance is real). */
function bearingFor(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return (h % 3600) / 10;
}

function RadarView({ leads, radiusKm }: { leads: Lead[]; radiusKm: number }) {
  const R = 130;
  const maxKm = Math.max(radiusKm, ...leads.map((l) => l.distance_km), 1);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <svg viewBox="-150 -150 300 300" className="h-full w-full" role="img" aria-label={`${leads.length} leads within ${maxKm.toFixed(0)} km`}>
        <defs>
          <radialGradient id="radar-bg" r="0.5">
            <stop offset="0" stopColor="#FEF3C7" />
            <stop offset="1" stopColor="#FDE68A" stopOpacity="0.55" />
          </radialGradient>
          <linearGradient id="radar-sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#EA580C" stopOpacity="0" />
            <stop offset="1" stopColor="#EA580C" stopOpacity="0.35" />
          </linearGradient>
        </defs>
        <circle r={R} fill="url(#radar-bg)" stroke="#F59E0B" strokeWidth="1.5" />
        {[0.25, 0.5, 0.75].map((f) => (
          <circle key={f} r={R * f} fill="none" stroke="#F59E0B" strokeOpacity="0.45" strokeDasharray="2 4" />
        ))}
        <line x1={-R} y1="0" x2={R} y2="0" stroke="#F59E0B" strokeOpacity="0.3" />
        <line x1="0" y1={-R} x2="0" y2={R} stroke="#F59E0B" strokeOpacity="0.3" />
        <g className="origin-center animate-radar">
          <path d={`M0 0 L${R} 0 A${R} ${R} 0 0 0 ${(R * Math.cos(-Math.PI / 3)).toFixed(2)} ${(R * Math.sin(-Math.PI / 3)).toFixed(2)} Z`} fill="url(#radar-sweep)" />
        </g>
        {[0.5, 1].map((f) => (
          <text key={f} x={4} y={-R * f + 12} fontSize="9" fill="#78350F">
            {(maxKm * f).toFixed(maxKm * f < 10 ? 1 : 0)} km
          </text>
        ))}
        {leads.map((l) => {
          const r = Math.min(l.distance_km / maxKm, 1) * (R - 8);
          const a = (bearingFor(l.booking_id) * Math.PI) / 180;
          const x = r * Math.cos(a);
          const y = r * Math.sin(a);
          return (
            <a key={l.booking_id} href={`#lead-${l.booking_id}`} aria-label={`${l.pooja_name}, ${l.distance_km} km`}>
              <circle cx={x.toFixed(2)} cy={y.toFixed(2)} r="11" fill={l.is_direct_request ? '#991B1B' : '#EA580C'} opacity="0.18">
                <animate attributeName="r" values="6;13;6" dur="2.4s" repeatCount="indefinite" />
              </circle>
              <circle cx={x.toFixed(2)} cy={y.toFixed(2)} r="5.5" fill={l.is_direct_request ? '#991B1B' : '#EA580C'} stroke="#fff" strokeWidth="1.5" />
            </a>
          );
        })}
        <circle r="7" fill="#451A03" />
        <circle r="3" fill="#F59E0B" />
      </svg>
    </div>
  );
}

export function LeadsRadar({ priest, initialLeads, upcoming }: { priest: PriestSummary; initialLeads: Lead[]; upcoming: BookingWithPooja[] }) {
  const supabase = createClient();
  const router = useRouter();
  const [leads, setLeads] = useState<Lead[]>(initialLeads);
  const [available, setAvailable] = useState(priest.is_available);
  const [togglingAvail, setTogglingAvail] = useState(false);
  const [busy, setBusy] = useState<{ id: string; action: 'accept' | 'decline' } | null>(null);
  const [notice, setNotice] = useState<{ tone: 'error' | 'success' | 'info'; text: string } | null>(null);
  const [live, setLive] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [freshIds, setFreshIds] = useState<Set<string>>(new Set());
  const debounce = useRef<number | null>(null);
  const known = useRef<Set<string>>(new Set(initialLeads.map((l) => l.booking_id)));

  const refetch = useCallback(async () => {
    setRefreshing(true);
    const { data, error } = await supabase.rpc('nearby_leads');
    setRefreshing(false);
    if (error) {
      setNotice({ tone: 'error', text: friendlyError(error) });
      return;
    }
    const next = (data ?? []) as Lead[];
    const added = next.filter((l) => !known.current.has(l.booking_id)).map((l) => l.booking_id);
    known.current = new Set(next.map((l) => l.booking_id));
    if (added.length) {
      setFreshIds(new Set(added));
      window.setTimeout(() => setFreshIds(new Set()), 6000);
    }
    setLeads(next);
  }, [supabase]);

  useEffect(() => {
    const channel = supabase
      .channel('lead-pings')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'lead_pings' }, () => {
        if (debounce.current) window.clearTimeout(debounce.current);
        debounce.current = window.setTimeout(() => void refetch(), 500);
      })
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED');
        if (status === 'SUBSCRIBED') void refetch();
      });
    // Direct-request windows open to everyone after 30 minutes and leads expire at their start
    // time without a ping, so also refresh periodically and when the tab regains focus.
    const interval = window.setInterval(() => void refetch(), 60000);
    const onVisible = () => document.visibilityState === 'visible' && void refetch();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (debounce.current) window.clearTimeout(debounce.current);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      void supabase.removeChannel(channel);
    };
  }, [refetch, supabase]);

  async function toggleAvailability() {
    setTogglingAvail(true);
    const { error } = await supabase.rpc('set_priest_availability', { p_available: !available });
    setTogglingAvail(false);
    if (error) return setNotice({ tone: 'error', text: friendlyError(error) });
    setAvailable(!available);
    setNotice({
      tone: 'info',
      text: !available ? 'You are available — devotees can now pick you and auto-assign can match you.' : 'You are now unavailable for new matches. You can still accept open leads below.',
    });
  }

  async function accept(l: Lead) {
    setBusy({ id: l.booking_id, action: 'accept' });
    setNotice(null);
    const { error } = await supabase.rpc('accept_booking', { p_booking_id: l.booking_id });
    if (error) {
      setBusy(null);
      setNotice({ tone: 'error', text: friendlyError(error) });
      void refetch();
      return;
    }
    router.push(`/priest/jobs/${l.booking_id}`);
  }

  async function decline(l: Lead) {
    if (!window.confirm(`Decline ${l.pooja_name} on ${formatDateIST(l.scheduled_start)}? It will no longer be shown to you.`)) return;
    setBusy({ id: l.booking_id, action: 'decline' });
    const { error } = await supabase.rpc('decline_booking', { p_booking_id: l.booking_id });
    setBusy(null);
    if (error) {
      setNotice({ tone: 'error', text: friendlyError(error) });
      void refetch();
      return;
    }
    setLeads((list) => list.filter((x) => x.booking_id !== l.booking_id));
  }

  const direct = useMemo(() => leads.filter((l) => l.is_direct_request), [leads]);
  const open = useMemo(() => leads.filter((l) => !l.is_direct_request), [leads]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading as="h1" eyebrow={`Pandit · ${priest.base_city}`} title="Nearby leads" subtitle={`Pooja requests within your ${priest.service_radius_km} km service radius, updated live.`} />
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? 'Live' : 'Connecting'}
            {refreshing && <Spinner className="h-3 w-3" />}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={available}
            onClick={toggleAvailability}
            disabled={togglingAvail}
            className={cn(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm font-semibold transition',
              available ? 'border-success/40 bg-green-50 text-success' : 'border-stone-300 bg-stone-100 text-muted',
            )}
          >
            <span className={cn('relative h-5 w-9 rounded-full transition', available ? 'bg-success' : 'bg-stone-300')}>
              <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', available ? 'left-[18px]' : 'left-0.5')} />
            </span>
            {available ? 'Available' : 'Unavailable'}
          </button>
        </div>
      </div>

      {notice && (
        <Alert tone={notice.tone === 'info' ? 'info' : notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-6">
          <div className="card-arch px-4 pt-6 pb-4">
            <p className="flex items-center gap-2 font-heading text-sm font-bold tracking-widest text-gold-deep uppercase">
              <Radar className="h-4 w-4" aria-hidden /> Radar
            </p>
            <RadarView leads={leads} radiusKm={priest.service_radius_km} />
            <div className="mt-2 flex justify-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-vermilion" /> Direct request
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-saffron" /> Open lead
              </span>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">Distances are exact; positions on the radar are indicative.</p>
          </div>

          <div className="card px-4 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Upcoming jobs</h2>
              <Link href="/priest/jobs" className="text-xs font-semibold text-saffron hover:underline">
                All jobs
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No accepted poojas yet.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {upcoming.map((b) => (
                  <li key={b.id}>
                    <Link href={`/priest/jobs/${b.id}`} className="block rounded-xl px-2 py-1.5 hover:bg-sand/60">
                      <span className="block text-sm font-semibold text-sandalwood">{b.poojas?.name}</span>
                      <span className="block text-xs text-muted">
                        {formatDateTimeIST(b.scheduled_start)} · {b.locality}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <div className="min-w-0 space-y-8">
          {leads.length === 0 ? (
            <EmptyState title="No open leads right now">
              New requests within {priest.service_radius_km} km appear here instantly. Keep this page open — the radar listens live.
            </EmptyState>
          ) : (
            <>
              {direct.length > 0 && (
                <section aria-labelledby="direct-h">
                  <h2 id="direct-h" className="flex items-center gap-2 text-lg font-bold">
                    <Star className="h-5 w-5 fill-gold text-gold" aria-hidden /> Requested you directly
                  </h2>
                  <ul className="mt-3 space-y-4">
                    {direct.map((l) => (
                      <LeadCard key={l.booking_id} lead={l} fresh={freshIds.has(l.booking_id)} busy={busy} onAccept={accept} onDecline={decline} />
                    ))}
                  </ul>
                </section>
              )}
              {open.length > 0 && (
                <section aria-labelledby="open-h">
                  <h2 id="open-h" className="text-lg font-bold">
                    Open leads near you
                  </h2>
                  <ul className="mt-3 space-y-4">
                    {open.map((l) => (
                      <LeadCard key={l.booking_id} lead={l} fresh={freshIds.has(l.booking_id)} busy={busy} onAccept={accept} onDecline={decline} />
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function LeadCard({
  lead: l,
  fresh,
  busy,
  onAccept,
  onDecline,
}: {
  lead: Lead;
  fresh: boolean;
  busy: { id: string; action: 'accept' | 'decline' } | null;
  onAccept: (l: Lead) => void;
  onDecline: (l: Lead) => void;
}) {
  const mine = busy?.id === l.booking_id;
  return (
    <li id={`lead-${l.booking_id}`} className={cn('card-arch scroll-mt-24 overflow-hidden p-2', fresh && 'animate-rise ring-4 ring-gold/40', l.is_direct_request && 'border-vermilion/40')}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <PoojaArt deity={l.deity} slug={l.pooja_slug} className="h-28 shrink-0 sm:h-auto sm:w-36" />
        <div className="min-w-0 flex-1 px-2 pb-2 sm:px-0 sm:pt-3 sm:pr-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold">{l.pooja_name}</h3>
              <p className="text-xs text-muted">
                {l.booking_code} · posted {timeAgo(l.created_at)}
              </p>
            </div>
            <div className="text-right">
              <p className="font-heading text-xl font-bold text-vermilion">{formatINR(l.dakshina_amount + l.samagri_amount)}</p>
              <p className="text-xs text-muted">
                Dakshina {formatINR(l.dakshina_amount)}
                {l.samagri_amount > 0 && ` + kit ${formatINR(l.samagri_amount)}`}
              </p>
            </div>
          </div>
          <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm text-sandalwood sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Date</dt>
              <CalendarDays className="h-4 w-4 text-saffron" aria-hidden />
              <dd>{formatDateIST(l.scheduled_start)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Muhurat</dt>
              <Clock className="h-4 w-4 text-saffron" aria-hidden />
              <dd>
                {l.muhurat_label.split(' · ')[0]} · {formatDuration(l.duration_minutes)}
              </dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Distance</dt>
              <Navigation className="h-4 w-4 text-saffron" aria-hidden />
              <dd className="font-semibold">{l.distance_km} km away</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Area</dt>
              <MapPin className="h-4 w-4 text-saffron" aria-hidden />
              <dd>
                {l.locality}, {l.city} {l.pincode}
              </dd>
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <dt className="sr-only">Samagri</dt>
              {l.samagri_option === 'KIT' ? <PackageCheck className="h-4 w-4 text-vermilion" aria-hidden /> : <ShoppingBasket className="h-4 w-4 text-saffron" aria-hidden />}
              <dd className={l.samagri_option === 'KIT' ? 'font-semibold text-vermilion' : ''}>
                {l.samagri_option === 'KIT' ? `Bring full Samagri Kit (${formatINR(l.samagri_amount)} included)` : 'Devotee arranges Samagri'}
              </dd>
            </div>
          </dl>
          <div className="mt-2 flex flex-wrap gap-2">
            {l.is_direct_request && <span className="badge bg-vermilion text-white">Direct request</span>}
            <span className="badge bg-sand text-gold-deep">{l.payment_option === 'ADVANCE' ? 'Advance paid' : 'Pay after pooja'}</span>
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={!!busy} onClick={() => onAccept(l)}>
              {mine && busy?.action === 'accept' ? <Spinner label="Accepting…" /> : (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Accept
                </>
              )}
            </button>
            <button type="button" className="btn-outline" disabled={!!busy} onClick={() => onDecline(l)}>
              {mine && busy?.action === 'decline' ? <Spinner /> : <X className="h-4 w-4" aria-hidden />} Decline
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
