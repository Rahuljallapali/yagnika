'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, CalendarOff, Users, Check, Clock, Languages, MapPin, Navigation, PackageCheck, Radar, ShoppingBasket, Star, X } from 'lucide-react';
import {
  localized,
  formatINR,
  type Lead,
} from '@yagnika/shared';
import { createClient } from '@/lib/supabase/client';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatDateTimeL, formatPoojaDurationL, timeAgoL } from '@/lib/i18n/format';
import { Alert, EmptyState, Spinner } from '@/components/ui/Feedback';
import { LiveDot } from '@/components/brand/Diya';
import { SectionHeading } from '@/components/brand/Ornament';
import { PoojaImage } from '@/components/media/PoojaImage';
import { PriestAvatar } from '@/components/priest/PriestCard';
import type { BookingWithPooja } from '@/components/booking/BookingListItem';

interface PriestSummary {
  id: string;
  full_name: string;
  avatar_url: string | null;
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
  const { t, fmt } = useI18n();
  const R = 130;
  const maxKm = Math.max(radiusKm, ...leads.map((l) => l.distance_km), 1);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[300px]">
      <svg viewBox="-150 -150 300 300" className="h-full w-full" role="img" aria-label={fmt(t.priest.radarAria, { n: leads.length, km: maxKm.toFixed(0) })}>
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
            {fmt(t.common.km, { n: (maxKm * f).toFixed(maxKm * f < 10 ? 1 : 0) })}
          </text>
        ))}
        {leads.map((l) => {
          const r = Math.min(l.distance_km / maxKm, 1) * (R - 8);
          const a = (bearingFor(l.booking_id) * Math.PI) / 180;
          const x = r * Math.cos(a);
          const y = r * Math.sin(a);
          return (
            <a key={l.booking_id} href={`#lead-${l.booking_id}`} aria-label={`${l.pooja_name}, ${fmt(t.common.km, { n: l.distance_km })}`}>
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

export function LeadsRadar({
  priest,
  initialLeads,
  upcoming,
  poojaNames,
  poojaImages,
  poojaMaxMinutes,
  poojaTeam,
}: {
  priest: PriestSummary;
  initialLeads: Lead[];
  upcoming: BookingWithPooja[];
  /** pooja id → name in the active language (nearby_leads returns English names) */
  poojaNames: Record<string, string>;
  /** pooja id → uploaded photo (null → generated artwork) */
  poojaImages: Record<string, string | null>;
  /** pooja id → longest duration for poojas whose length varies */
  poojaMaxMinutes: Record<string, number | null>;
  /** Pandits each pooja needs (the lead brings the others) */
  poojaTeam: Record<string, number>;
}) {
  const supabase = createClient();
  const { locale, t, fmt, err: errText } = useI18n();
  const P = t.priest;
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
      setNotice({ tone: 'error', text: errText(error) });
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
  }, [supabase, errText]);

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
    if (error) return setNotice({ tone: 'error', text: errText(error) });
    setAvailable(!available);
    setNotice({
      tone: 'info',
      text: !available ? P.nowAvailable : P.nowUnavailable,
    });
  }

  async function accept(l: Lead) {
    setBusy({ id: l.booking_id, action: 'accept' });
    setNotice(null);
    const { error } = await supabase.rpc('accept_booking', { p_booking_id: l.booking_id });
    if (error) {
      setBusy(null);
      setNotice({ tone: 'error', text: errText(error) });
      void refetch();
      return;
    }
    router.push(`/priest/jobs/${l.booking_id}`);
  }

  async function decline(l: Lead) {
    if (!window.confirm(fmt(P.declineConfirm, { pooja: l.pooja_name, date: formatDateL(l.scheduled_start, locale) }))) return;
    setBusy({ id: l.booking_id, action: 'decline' });
    const { error } = await supabase.rpc('decline_booking', { p_booking_id: l.booking_id });
    setBusy(null);
    if (error) {
      setNotice({ tone: 'error', text: errText(error) });
      void refetch();
      return;
    }
    setLeads((list) => list.filter((x) => x.booking_id !== l.booking_id));
  }

  // Pooja names in the active language (the RPC returns English).
  const named = useMemo(() => leads.map((l) => ({ ...l, pooja_name: poojaNames[l.pooja_id] ?? l.pooja_name })), [leads, poojaNames]);
  const direct = useMemo(() => named.filter((l) => l.is_direct_request), [named]);
  const open = useMemo(() => named.filter((l) => !l.is_direct_request), [named]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={64} />
          <SectionHeading
            as="h1"
            eyebrow={fmt(P.leadsEyebrow, { city: priest.base_city })}
            title={P.leadsTitle}
            subtitle={fmt(P.leadsSubtitle, { radius: priest.service_radius_km })}
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-muted">
            <LiveDot tone={live ? 'green' : 'grey'} className="!h-2 !w-2" /> {live ? t.common.live : t.common.connecting}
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
            {available ? P.available : P.unavailable}
          </button>
          <Link href="/priest/profile#days-off" className="btn-ghost btn-sm">
            <CalendarOff className="h-4 w-4" aria-hidden /> {P.daysOffLink}
          </Link>
        </div>
      </div>

      {notice && (
        <Alert tone={notice.tone === 'info' ? 'info' : notice.tone} className="mt-4">
          {notice.text}
        </Alert>
      )}
      {!priest.avatar_url && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gold/40 bg-sand/60 px-4 py-3 text-sm text-sandalwood">
          <span>{P.addPhoto}</span>
          <Link href="/priest/profile#photo" className="btn-outline btn-sm">
            {P.addPhotoCta}
          </Link>
        </div>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-6">
          <div className="card-arch px-4 pt-6 pb-4">
            <p className="flex items-center gap-2 font-heading text-sm font-bold tracking-widest text-gold-deep uppercase">
              <Radar className="h-4 w-4" aria-hidden /> {P.radar}
            </p>
            <RadarView leads={named} radiusKm={priest.service_radius_km} />
            <div className="mt-2 flex justify-center gap-4 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-vermilion" /> {P.direct}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2.5 w-2.5 rounded-full bg-saffron" /> {P.open}
              </span>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted">{P.indicative}</p>
          </div>

          <div className="card px-4 py-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">{P.upcoming}</h2>
              <Link href="/priest/jobs" className="text-xs font-semibold text-saffron hover:underline">
                {P.allJobs}
              </Link>
            </div>
            {upcoming.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{P.noAccepted}</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {upcoming.map((b) => (
                  <li key={b.id}>
                    <Link href={`/priest/jobs/${b.id}`} className="block rounded-xl px-2 py-1.5 hover:bg-sand/60">
                      <span className="block text-sm font-semibold text-sandalwood">{b.poojas ? localized(b.poojas, 'name', locale) : ''}</span>
                      <span className="block text-xs text-muted">
                        {formatDateTimeL(b.scheduled_start, locale)} · {b.locality}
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
            <EmptyState title={P.noLeadsTitle}>
              {fmt(P.noLeadsText, { radius: priest.service_radius_km })}
            </EmptyState>
          ) : (
            <>
              {direct.length > 0 && (
                <section aria-labelledby="direct-h">
                  <h2 id="direct-h" className="flex items-center gap-2 text-lg font-bold">
                    <Star className="h-5 w-5 fill-gold text-gold" aria-hidden /> {P.requestedYou}
                  </h2>
                  <ul className="mt-3 space-y-4">
                    {direct.map((l) => (
                      <LeadCard key={l.booking_id} lead={l} imageUrl={poojaImages[l.pooja_id] ?? null} maxMinutes={poojaMaxMinutes[l.pooja_id] ?? null} team={poojaTeam[l.pooja_id] ?? 1} fresh={freshIds.has(l.booking_id)} busy={busy} onAccept={accept} onDecline={decline} />
                    ))}
                  </ul>
                </section>
              )}
              {open.length > 0 && (
                <section aria-labelledby="open-h">
                  <h2 id="open-h" className="text-lg font-bold">
                    {P.openNear}
                  </h2>
                  <ul className="mt-3 space-y-4">
                    {open.map((l) => (
                      <LeadCard key={l.booking_id} lead={l} imageUrl={poojaImages[l.pooja_id] ?? null} maxMinutes={poojaMaxMinutes[l.pooja_id] ?? null} team={poojaTeam[l.pooja_id] ?? 1} fresh={freshIds.has(l.booking_id)} busy={busy} onAccept={accept} onDecline={decline} />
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
  imageUrl,
  maxMinutes,
  team,
  fresh,
  busy,
  onAccept,
  onDecline,
}: {
  lead: Lead;
  imageUrl: string | null;
  maxMinutes: number | null;
  team: number;
  fresh: boolean;
  busy: { id: string; action: 'accept' | 'decline' } | null;
  onAccept: (l: Lead) => void;
  onDecline: (l: Lead) => void;
}) {
  const { locale, t, fmt } = useI18n();
  const P = t.priest;
  const mine = busy?.id === l.booking_id;
  return (
    <li id={`lead-${l.booking_id}`} className={cn('card-arch scroll-mt-24 overflow-hidden p-2', fresh && 'animate-rise ring-4 ring-gold/40', l.is_direct_request && 'border-vermilion/40')}>
      <div className="flex flex-col gap-4 sm:flex-row">
        <PoojaImage pooja={{ slug: l.pooja_slug, deity: l.deity, image_url: imageUrl }} alt="" ratio="fill" className="h-32 w-full shrink-0 sm:h-auto sm:w-40" />
        <div className="min-w-0 flex-1 px-2 pb-2 sm:px-0 sm:pt-3 sm:pr-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="font-heading text-lg font-bold">{l.pooja_name}</h3>
              <p className="text-xs text-muted">
                {fmt(P.posted, { code: l.booking_code, ago: timeAgoL(l.created_at, locale) })}
              </p>
            </div>
            {l.direct_balance != null ? (
              <div className="text-right">
                <p className="text-xs font-semibold text-sandalwood-soft">{t.commission.collectLabel}</p>
                <p className="font-heading text-xl font-bold text-vermilion" data-testid="lead-direct">
                  {formatINR(l.direct_balance)}
                </p>
                <p className="text-xs text-muted">
                  {t.commission.dakshinaTotal} {formatINR(l.dakshina_amount)}
                </p>
              </div>
            ) : (
              <div className="text-right">
                <p className="font-heading text-xl font-bold text-vermilion">{formatINR(l.dakshina_amount + l.samagri_amount)}</p>
                <p className="text-xs text-muted">
                  {fmt(P.dakshinaLine, { amount: formatINR(l.dakshina_amount) })}
                  {l.samagri_amount > 0 && fmt(P.kitLine, { amount: formatINR(l.samagri_amount) })}
                </p>
              </div>
            )}
          </div>
          <dl className="mt-3 grid gap-x-4 gap-y-1.5 text-sm text-sandalwood sm:grid-cols-2">
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">{P.date}</dt>
              <CalendarDays className="h-4 w-4 text-saffron" aria-hidden />
              <dd>{formatDateL(l.scheduled_start, locale)}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">{P.muhurat}</dt>
              <Clock className="h-4 w-4 text-saffron" aria-hidden />
              <dd>
                {l.muhurat_label.split(' · ')[0]} · {formatPoojaDurationL({ duration_minutes: l.duration_minutes, duration_max_minutes: maxMinutes }, locale)}
              </dd>
            </div>
            {team > 1 && (
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <Users className="h-4 w-4 text-saffron" aria-hidden />
                <dd className="font-semibold text-saffron-dark">{fmt(t.priest.team, { n: team })}</dd>
              </div>
            )}
            {l.preferred_language && (
              <div className="flex items-center gap-1.5 sm:col-span-2">
                <Languages className="h-4 w-4 text-saffron" aria-hidden />
                <dd>{fmt(P.langPref, { lang: t.priestForm.languageNames[l.preferred_language] ?? l.preferred_language })}</dd>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">{P.distance}</dt>
              <Navigation className="h-4 w-4 text-saffron" aria-hidden />
              <dd className="font-semibold">{fmt(P.kmAway, { n: l.distance_km })}</dd>
            </div>
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">{P.area}</dt>
              <MapPin className="h-4 w-4 text-saffron" aria-hidden />
              <dd>
                {l.locality}, {l.city} {l.pincode}
              </dd>
            </div>
            <div className="flex items-center gap-1.5 sm:col-span-2">
              <dt className="sr-only">{P.samagri}</dt>
              {l.samagri_option === 'KIT' ? <PackageCheck className="h-4 w-4 text-vermilion" aria-hidden /> : <ShoppingBasket className="h-4 w-4 text-saffron" aria-hidden />}
              <dd className={l.samagri_option === 'KIT' ? 'font-semibold text-vermilion' : ''}>
                {l.samagri_option === 'KIT' ? fmt(P.bringKit, { amount: formatINR(l.samagri_amount) }) : P.devoteeArranges}
              </dd>
            </div>
          </dl>
          <div className="mt-2 flex flex-wrap gap-2">
            {l.is_direct_request && <span className="badge bg-vermilion text-white">{P.direct}</span>}
            {l.direct_balance != null ? (
              <span className="badge bg-sand text-gold-deep">{t.commission.youCollectSub}</span>
            ) : (
              <span className="badge bg-sand text-gold-deep">{l.payment_option === 'ADVANCE' ? P.advancePaid : P.payAfter}</span>
            )}
          </div>
          <div className="mt-4 flex gap-2">
            <button type="button" className="btn-primary flex-1 sm:flex-none" disabled={!!busy} onClick={() => onAccept(l)}>
              {mine && busy?.action === 'accept' ? <Spinner label={P.accepting} /> : (
                <>
                  <Check className="h-4 w-4" aria-hidden /> {P.accept}
                </>
              )}
            </button>
            <button type="button" className="btn-outline" disabled={!!busy} onClick={() => onDecline(l)}>
              {mine && busy?.action === 'decline' ? <Spinner /> : <X className="h-4 w-4" aria-hidden />} {P.decline}
            </button>
          </div>
        </div>
      </div>
    </li>
  );
}
