'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { Info, MapPin, Search, Sparkles } from 'lucide-react';
import { BIRTH_PLACES, computeJathakam, isHHMM, localizeJathakam, todayIST, type Jathakam } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL, formatTimeL } from '@/lib/i18n/format';
import { searchPlaces, type Place } from '@/lib/geocode';
import { Alert, Spinner } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';

const OTHER = '__other__';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

interface Result {
  name: string;
  date: string;
  place: string;
  j: Jathakam;
}

/** Basic Jathakam: birth date, time (IST) and place → nakshatra, pada, rashi, lagna, naming letters. */
export function JathakamForm() {
  const { locale, t, fmt } = useI18n();
  const j = t.jathakam;
  const today = useMemo(() => todayIST(), []);
  const [name, setName] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [cityId, setCityId] = useState(BIRTH_PLACES[0].id);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [other, setOther] = useState<Place | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<Result | null>(null);

  const city = BIRTH_PLACES.find((p) => p.id === cityId) ?? null;

  async function search() {
    if (!query.trim()) return;
    setSearching(true);
    try {
      setFound(await searchPlaces(query, locale));
    } catch {
      setFound([]);
    } finally {
      setSearching(false);
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const point = cityId === OTHER ? other && { lat: other.lat, lng: other.lng, label: other.city ?? other.label.split(',')[0] } : city && { lat: city.lat, lng: city.lng, label: city.names[locale] };
    if (!ISO_DATE.test(date) || !isHHMM(time) || !point) return setError(j.invalid);
    if (date > today) return setError(j.future);
    setResult({ name: name.trim(), date, place: point.label, j: computeJathakam(date, time, point.lat, point.lng) });
  }

  const l = result ? localizeJathakam(result.j, locale) : null;
  const nearEdge = result ? result.j.lagnaDegree < 1 || result.j.lagnaDegree > 29 : false;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
      <form onSubmit={submit} noValidate className="card space-y-4 p-5">
        <div>
          <label htmlFor="jk-name" className="label">
            {j.name}
          </label>
          <input id="jk-name" className="input" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="jk-date" className="label">
              {j.birthDate}
            </label>
            <input id="jk-date" type="date" className="input" min="1900-01-01" max={today} required value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div>
            <label htmlFor="jk-time" className="label">
              {j.birthTime}
            </label>
            <input id="jk-time" type="time" className="input" required value={time} onChange={(e) => setTime(e.target.value)} aria-describedby="jk-time-hint" />
            <p id="jk-time-hint" className="hint">
              {j.birthTimeHint}
            </p>
          </div>
        </div>
        <div>
          <label htmlFor="jk-city" className="label">
            {j.birthPlace}
          </label>
          <select id="jk-city" className="input" value={cityId} onChange={(e) => setCityId(e.target.value)}>
            {BIRTH_PLACES.map((p) => (
              <option key={p.id} value={p.id}>
                {p.names[locale]}
              </option>
            ))}
            <option value={OTHER}>{j.otherPlace}</option>
          </select>
        </div>
        {cityId === OTHER && (
          <div className="surface space-y-3 p-3">
            <label htmlFor="jk-search" className="label">
              {j.searchPlace}
            </label>
            <div className="flex gap-2">
              <input
                id="jk-search"
                className="input"
                placeholder={j.searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void search();
                  }
                }}
              />
              <button type="button" className="btn-outline shrink-0" onClick={search} disabled={searching}>
                {searching ? <Spinner /> : <Search className="h-4 w-4" aria-hidden />} {j.search}
              </button>
            </div>
            {found && found.length === 0 && <p className="text-sm text-muted">{j.noPlaces}</p>}
            {found && found.length > 0 && (
              <ul className="space-y-1">
                {found.map((p) => (
                  <li key={`${p.lat},${p.lng}`}>
                    <button
                      type="button"
                      onClick={() => setOther(p)}
                      aria-pressed={other === p}
                      className={cn('flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sand', other === p && 'bg-sand font-semibold')}
                    >
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden /> {p.label}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {error && <Alert tone="error">{error}</Alert>}
        <button type="submit" className="btn-primary w-full">
          <Sparkles className="h-4 w-4" aria-hidden /> {j.calculate}
        </button>
      </form>

      <div aria-live="polite">
        {result && l && (
          <section className="card-arch space-y-4 p-6" aria-labelledby="jk-result">
            <div className="text-center">
              <h2 id="jk-result" className="font-heading text-xl font-bold text-vermilion">
                {result.name ? fmt(j.resultFor, { name: result.name }) : j.result}
              </h2>
              <p className="mt-1 text-sm text-sandalwood-soft">
                {fmt(j.born, { date: formatDateL(`${result.date}T12:00:00+05:30`, locale), time: formatTimeL(result.j.birth), place: result.place })}
              </p>
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <Fact label={j.nakshatra} value={l.nakshatra} sub={fmt(j.pada, { n: result.j.pada })} big />
              <Fact label={j.rashi} value={l.rashi} big />
              <Fact label={j.lagna} value={l.lagna} big />
              <Fact label={j.sunRashi} value={l.sunRashi} />
              <Fact label={j.tithi} value={l.tithi} />
              <Fact label={j.vara} value={l.vara} />
              <Fact label={j.yoga} value={l.yoga} />
              <Fact label={j.karana} value={l.karana} />
            </dl>
            <div className="surface p-4 text-center">
              <p className="text-sm font-semibold text-sandalwood">{j.namaAksharalu}</p>
              <p className="mt-2 flex flex-wrap justify-center gap-2">
                {l.namaAksharalu.map((a, i) => (
                  <span
                    key={i}
                    className={cn('badge px-3 py-1 text-base', i === result.j.pada - 1 ? 'bg-linear-to-r from-gold to-saffron text-white' : 'bg-white text-sandalwood')}
                    title={fmt(j.padaAkshara, { n: i + 1 })}
                  >
                    {a}
                  </span>
                ))}
              </p>
              <p className="mt-2 text-xs text-muted">
                {fmt(j.padaAkshara, { n: result.j.pada })}: <strong>{l.padaAkshara}</strong>
              </p>
            </div>
            {nearEdge && <Alert tone="warning">{j.lagnaNearEdge}</Alert>}
            <p className="flex items-start gap-2 text-xs text-muted">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {j.disclaimer}
            </p>
            <Link href="/poojas" className="btn-outline btn-sm">
              {j.bookPooja}
            </Link>
          </section>
        )}
      </div>
    </div>
  );
}

function Fact({ label, value, sub, big }: { label: string; value: string; sub?: string; big?: boolean }) {
  return (
    <div className={cn('rounded-xl border border-line bg-white/80 p-3', big && 'col-span-2 sm:col-span-1')}>
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className={cn('font-heading font-bold text-sandalwood', big ? 'text-lg' : 'text-base')}>
        {value}
        {sub && <span className="ml-1 text-sm font-semibold text-gold-deep">· {sub}</span>}
      </dd>
    </div>
  );
}
