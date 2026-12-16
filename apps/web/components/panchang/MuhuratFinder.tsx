'use client';

import Link from 'next/link';
import { useMemo, useState, type FormEvent } from 'react';
import { CalendarCheck, ChevronDown, Info, Moon, Search, Sun } from 'lucide-react';
import {
  addDaysISO,
  BIRTH_PLACES,
  calendarTithiName,
  findMuhurats,
  LUNAR_MONTH_NAMES,
  MUHURAT_OCCASION_NAMES,
  MUHURAT_OCCASIONS,
  MUHURAT_RULES,
  PANCHANG_NAMES,
  todayIST,
  validBookingDate,
  type MuhuratDay,
  type MuhuratOccasion,
} from '@yagnika/shared';
import { useI18n } from '@/lib/i18n/client';
import { formatDayLongL, formatTimeL, monthLongL } from '@/lib/i18n/format';
import { cn } from '@/lib/utils';

const CHUNK_DAYS = 91;
const MAX_DAYS = 400;
const istDate = (d: Date) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10);

interface FinderState {
  occasion: MuhuratOccasion;
  cityId: string;
  janma: number | null;
  from: string;
  /** First day not yet searched */
  until: string;
  days: MuhuratDay[];
}

/** Occasion → good days and time windows (see findMuhurats). */
export function MuhuratFinder({ initialOccasion }: { initialOccasion?: MuhuratOccasion }) {
  const { locale, t, fmt, plural } = useI18n();
  const F = t.muhuratFinder;
  const today = useMemo(() => todayIST(), []);
  const [occasion, setOccasion] = useState<MuhuratOccasion>(initialOccasion ?? 'VIVAHA');
  const [cityId, setCityId] = useState(BIRTH_PLACES[0].id);
  const [janma, setJanma] = useState<number | null>(null);
  const [from, setFrom] = useState(today);
  const [search, setSearch] = useState<FinderState | null>(null);

  // "Starting from": today, then the 1st of each of the next 11 months
  const starts = useMemo(() => {
    const out = [{ iso: today, label: F.thisMonth }];
    let [y, m] = today.split('-').map(Number);
    for (let i = 0; i < 11; i++) {
      m += 1;
      if (m > 12) {
        m = 1;
        y += 1;
      }
      out.push({ iso: `${y}-${String(m).padStart(2, '0')}-01`, label: `${monthLongL(m - 1, locale)} ${y}` });
    }
    return out;
  }, [today, locale, F.thisMonth]);

  function run(base: Omit<FinderState, 'until' | 'days'>, start: string, prior: MuhuratDay[]) {
    const city = BIRTH_PLACES.find((c) => c.id === base.cityId) ?? BIRTH_PLACES[0];
    const days = findMuhurats(base.occasion, start, CHUNK_DAYS, city.lat, city.lng, base.janma);
    setSearch({ ...base, until: addDaysISO(start, CHUNK_DAYS), days: [...prior, ...days] });
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    run({ occasion, cityId, janma, from }, from, []);
  }

  const city = BIRTH_PLACES.find((c) => c.id === (search?.cityId ?? cityId)) ?? BIRTH_PLACES[0];
  const byMonth = new Map<string, MuhuratDay[]>();
  for (const d of search?.days ?? []) {
    const key = d.iso.slice(0, 7);
    byMonth.set(key, [...(byMonth.get(key) ?? []), d]);
  }
  const canMore = search ? addDaysISO(search.from, MAX_DAYS) > search.until : false;
  const pooja = search ? MUHURAT_RULES[search.occasion].pooja : null;

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="card grid gap-4 p-5 md:grid-cols-2 lg:grid-cols-4">
        <div className="md:col-span-2 lg:col-span-4">
          <span className="label" id="mf-occ">
            {F.occasion}
          </span>
          <div className="flex flex-wrap gap-2" role="group" aria-labelledby="mf-occ">
            {MUHURAT_OCCASIONS.map((o) => (
              <button key={o} type="button" className="chip" aria-pressed={occasion === o} onClick={() => setOccasion(o)}>
                {MUHURAT_OCCASION_NAMES[o][locale]}
              </button>
            ))}
          </div>
        </div>
        <Select id="mf-city" label={F.city} value={cityId} onChange={setCityId} options={BIRTH_PLACES.map((c) => ({ value: c.id, label: c.names[locale] }))} />
        <Select id="mf-from" label={F.from} value={from} onChange={setFrom} options={starts.map((s) => ({ value: s.iso, label: s.label }))} />
        <div className="md:col-span-2 lg:col-span-1">
          <Select
            id="mf-janma"
            label={F.janma}
            value={janma === null ? '' : String(janma)}
            onChange={(v) => setJanma(v === '' ? null : Number(v))}
            options={[{ value: '', label: F.notKnown }, ...PANCHANG_NAMES[locale].nakshatra.map((n, i) => ({ value: String(i), label: n }))]}
            hint={F.janmaHint}
          />
        </div>
        <div className="flex items-end">
          <button type="submit" className="btn-primary w-full">
            <Search className="h-4 w-4" aria-hidden /> {F.find}
          </button>
        </div>
      </form>

      {search && (
        <section aria-labelledby="mf-results" aria-live="polite" className="space-y-6">
          <div>
            <h2 id="mf-results" className="font-heading text-xl font-bold text-vermilion">
              {MUHURAT_OCCASION_NAMES[search.occasion][locale]} · {plural(search.days.length, F.goodDays)}
            </h2>
            <p className="mt-1 text-sm text-sandalwood-soft">
              {fmt(F.range, { from: formatDayLongL(search.from, locale), to: formatDayLongL(addDaysISO(search.until, -1), locale) })} · {fmt(F.timesFor, { city: city.names[locale] })}
            </p>
          </div>

          {search.days.length === 0 && <p className="card p-5 text-sm text-sandalwood-soft">{F.none}</p>}

          {[...byMonth].map(([ym, days]) => (
            <div key={ym}>
              <h3 className="mb-3 font-heading text-lg font-bold text-sandalwood">
                {monthLongL(Number(ym.slice(5, 7)) - 1, locale)} {ym.slice(0, 4)}
              </h3>
              <ul className="grid gap-3 md:grid-cols-2">
                {days.map((d) => {
                  const first = d.windows[0];
                  const bookable = pooja && validBookingDate(d.iso, today);
                  return (
                    <li key={d.iso} className="card p-4">
                      <p className="font-semibold text-sandalwood">{formatDayLongL(d.iso, locale)}</p>
                      <p className="text-xs text-sandalwood-soft">
                        {LUNAR_MONTH_NAMES[locale][d.month]} · {calendarTithiName({ tithi: first.tithi }, locale)} · {PANCHANG_NAMES[locale].nakshatra[first.nakshatra]}
                      </p>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {d.windows.map((w) => {
                          const nextDay = istDate(w.end) !== d.iso;
                          return (
                            <li
                              key={w.start.toISOString()}
                              className={cn('inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm', w.abhijit ? 'border-gold bg-amber-50 font-semibold text-sandalwood' : 'border-line bg-white text-sandalwood')}
                            >
                              {w.night ? <Moon className="h-3.5 w-3.5 text-gold-deep" aria-label={F.night} /> : <Sun className="h-3.5 w-3.5 text-saffron" aria-hidden />}
                              {formatTimeL(w.start)} – {formatTimeL(w.end)}
                              {nextDay && <span className="text-xs text-muted">({F.nextMorning})</span>}
                              {w.abhijit && <span className="text-xs text-gold-deep">· {F.abhijit}</span>}
                            </li>
                          );
                        })}
                      </ul>
                      {bookable && (
                        <Link href={`/poojas/${pooja}?date=${d.iso}`} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
                          <CalendarCheck className="h-4 w-4" aria-hidden /> {F.book}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          {canMore && (
            <button type="button" className="btn-outline mx-auto flex" onClick={() => run(search, search.until, search.days)}>
              <ChevronDown className="h-4 w-4" aria-hidden /> {F.showMore}
            </button>
          )}
        </section>
      )}

      <p className="flex items-start gap-2 text-xs text-muted">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {F.rulesNote}
      </p>
    </div>
  );
}

function Select({ id, label, value, onChange, options, hint }: { id: string; label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} aria-describedby={hint ? `${id}-hint` : undefined}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}
