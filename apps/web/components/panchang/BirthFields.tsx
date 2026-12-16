'use client';

import { useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { BIRTH_PLACES, isHHMM, type Locale } from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { searchPlaces, type Place } from '@/lib/geocode';
import { Spinner } from '@/components/ui/Feedback';
import { cn } from '@/lib/utils';

const OTHER = '__other__';
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export interface BirthValue {
  name: string;
  date: string;
  time: string;
  cityId: string;
  other: Place | null;
}

export const emptyBirth = (): BirthValue => ({ name: '', date: '', time: '', cityId: BIRTH_PLACES[0].id, other: null });

export interface ResolvedBirth {
  name: string;
  date: string;
  time: string;
  lat: number;
  lng: number;
  place: string;
}

/** Checks a filled-in form: the birth details, or why they cannot be used. */
export function resolveBirth(v: BirthValue, locale: Locale, today: string): ResolvedBirth | 'invalid' | 'future' {
  const city = BIRTH_PLACES.find((p) => p.id === v.cityId);
  const point =
    v.cityId === OTHER ? v.other && { lat: v.other.lat, lng: v.other.lng, label: v.other.city ?? v.other.label.split(',')[0] } : city && { lat: city.lat, lng: city.lng, label: city.names[locale] };
  if (!ISO_DATE.test(v.date) || !isHHMM(v.time) || !point) return 'invalid';
  if (v.date > today) return 'future';
  return { name: v.name.trim(), date: v.date, time: v.time, lat: point.lat, lng: point.lng, place: point.label };
}

/** Name, date, time (IST) and place of birth — a common city or a searched place. */
export function BirthFields({ idPrefix, value, onChange, today, nameLabel }: { idPrefix: string; value: BirthValue; onChange: (v: BirthValue) => void; today: string; nameLabel?: string }) {
  const { locale, t } = useI18n();
  const j = t.jathakam;
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const set = (patch: Partial<BirthValue>) => onChange({ ...value, ...patch });
  const id = (s: string) => `${idPrefix}-${s}`;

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

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={id('name')} className="label">
          {nameLabel ?? j.name}
        </label>
        <input id={id('name')} className="input" autoComplete="off" value={value.name} onChange={(e) => set({ name: e.target.value })} maxLength={80} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={id('date')} className="label">
            {j.birthDate}
          </label>
          <input id={id('date')} type="date" className="input" min="1900-01-01" max={today} required value={value.date} onChange={(e) => set({ date: e.target.value })} />
        </div>
        <div>
          <label htmlFor={id('time')} className="label">
            {j.birthTime}
          </label>
          <input id={id('time')} type="time" className="input" required value={value.time} onChange={(e) => set({ time: e.target.value })} aria-describedby={id('time-hint')} />
          <p id={id('time-hint')} className="hint">
            {j.birthTimeHint}
          </p>
        </div>
      </div>
      <div>
        <label htmlFor={id('city')} className="label">
          {j.birthPlace}
        </label>
        <select id={id('city')} className="input" value={value.cityId} onChange={(e) => set({ cityId: e.target.value })}>
          {BIRTH_PLACES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.names[locale]}
            </option>
          ))}
          <option value={OTHER}>{j.otherPlace}</option>
        </select>
      </div>
      {value.cityId === OTHER && (
        <div className="surface space-y-3 p-3">
          <label htmlFor={id('search')} className="label">
            {j.searchPlace}
          </label>
          <div className="flex gap-2">
            <input
              id={id('search')}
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
                    onClick={() => set({ other: p })}
                    aria-pressed={value.other === p}
                    className={cn('flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-sand', value.other === p && 'bg-sand font-semibold')}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden /> {p.label}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
