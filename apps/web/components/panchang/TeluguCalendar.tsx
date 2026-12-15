'use client';

import { useMemo, useState } from 'react';
import { CalendarHeart, Info } from 'lucide-react';
import {
  DAY_MARKER_NAMES,
  FESTIVAL_NAMES,
  LUNAR_MONTH_NAMES,
  ADHIKA_LABEL,
  MASAM_LABEL,
  PANCHANG_NAMES,
  addDaysISO,
  monthHeadings,
  shiftMonth,
  teluguCalendarDays,
  todayIST,
  type CalendarDay,
} from '@yagnika/shared';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { PanchangWidget, type PanchangLocation } from '@/components/panchang/PanchangWidget';
import { useI18n } from '@/lib/i18n/client';
import { formatDateL } from '@/lib/i18n/format';

const pad = (n: number) => String(n).padStart(2, '0');

/** Telugu month calendar: tithi on every day, festivals highlighted, full Panchangam for the chosen day. */
export function TeluguCalendar({
  initialLocation,
  poojas,
  initialDate,
}: {
  initialLocation: PanchangLocation;
  poojas: { slug: string; name: string }[];
  /** Day to open first (e.g. from the full-year view); defaults to today */
  initialDate?: string;
}) {
  const { locale, t, fmt } = useI18n();
  const c = t.calendar;
  const today = useMemo(() => todayIST(), []);
  const [selected, setSelected] = useState(initialDate ?? today);
  const [view, setView] = useState(() => shiftMonth(initialDate ?? today, 0));
  const { lat, lng } = initialLocation;

  const days = useMemo(() => {
    const first = `${view.year}-${pad(view.month)}-01`;
    const last = addDaysISO(`${view.month === 12 ? view.year + 1 : view.year}-${pad(view.month === 12 ? 1 : view.month + 1)}-01`, -1);
    return teluguCalendarDays(first, last, lat, lng);
  }, [view, lat, lng]);
  const byIso = useMemo(() => new Map(days.map((d) => [d.iso, d])), [days]);
  const heads = useMemo(() => monthHeadings(days, locale), [days, locale]);
  const names = PANCHANG_NAMES[locale];
  const tithiName = (d: CalendarDay) => (d.tithi === 30 ? names.amavasya : names.tithi[(d.tithi - 1) % 15]);
  const fest = (id: keyof typeof FESTIVAL_NAMES) => FESTIVAL_NAMES[id][locale];
  const sel = byIso.get(selected) ?? null;
  const events = days.filter((d) => d.festivals.length > 0 || d.markers.length > 0);

  return (
    <div id="month" className="scroll-mt-24 space-y-6">
      <div className="text-center">
        <p className="font-heading text-lg font-bold text-vermilion">{heads.samvatsara.join(' / ')}</p>
        <p className="text-sm text-sandalwood-soft">
          {heads.masams.join(' – ')} {MASAM_LABEL[locale]}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-4">
          <MonthCalendar
            value={selected}
            onChange={setSelected}
            view={view}
            onViewChange={setView}
            locale={locale}
            labels={{ prev: t.booking.prevMonth, next: t.booking.nextMonth, calendar: c.title }}
            renderDay={(iso) => {
              const d = byIso.get(iso);
              if (!d) return null;
              return d.festivals.length ? fest(d.festivals[0]) : tithiName(d);
            }}
            dayTone={(iso) => (byIso.get(iso)?.festivals.length ? 'festival' : null)}
          />
          <p className="flex items-start gap-2 text-xs text-muted">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden /> {fmt(c.disclaimer, { place: initialLocation.label ?? t.panchang.yourLocation })}
          </p>
        </div>

        <div className="space-y-4">
          {sel && (
            <div className="surface p-4">
              <p className="font-heading text-lg font-bold text-sandalwood">{formatDateL(`${sel.iso}T12:00:00+05:30`, locale)}</p>
              <p className="text-sm text-sandalwood-soft">
                {sel.adhika ? `${ADHIKA_LABEL[locale]} ` : ''}
                {LUNAR_MONTH_NAMES[locale][sel.month]} {MASAM_LABEL[locale]} · {sel.tithi <= 15 ? names.paksha.Shukla : names.paksha.Krishna} · {tithiName(sel)}
              </p>
              {(sel.festivals.length > 0 || sel.markers.length > 0) && (
                <ul className="mt-2 flex flex-wrap gap-2">
                  {sel.festivals.map((f) => (
                    <li key={f} className="badge bg-linear-to-r from-gold to-saffron text-white">
                      <CalendarHeart className="h-3 w-3" aria-hidden /> {fest(f)}
                    </li>
                  ))}
                  {sel.markers.map((m) => (
                    <li key={m} className="badge bg-sand text-gold-deep">
                      {DAY_MARKER_NAMES[m][locale]}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <PanchangWidget
            isoDate={selected}
            initialLocation={initialLocation}
            poojas={poojas}
            compact
            heading={selected === today ? t.panchang.aajKa : c.dayPanchang}
          />
        </div>
      </div>

      <section aria-labelledby="month-festivals" className="surface p-4 sm:p-5">
        <h2 id="month-festivals" className="font-heading text-lg font-bold text-sandalwood">
          {c.festivalsThisMonth}
        </h2>
        {events.length === 0 ? (
          <p className="mt-2 text-sm text-sandalwood-soft">{c.noFestivals}</p>
        ) : (
          <ul className="mt-3 divide-y divide-dashed divide-line">
            {events.map((d) => (
              <li key={d.iso}>
                <button type="button" onClick={() => setSelected(d.iso)} className="flex w-full items-baseline justify-between gap-3 py-2 text-left hover:text-saffron">
                  <span className="text-sm font-semibold text-sandalwood">{formatDateL(`${d.iso}T12:00:00+05:30`, locale)}</span>
                  <span className="text-right text-sm">
                    {d.festivals.map((f) => (
                      <span key={f} className="block font-semibold text-vermilion">
                        {fest(f)}
                      </span>
                    ))}
                    {d.markers.length > 0 && <span className="block text-xs text-gold-deep">{d.markers.map((m) => DAY_MARKER_NAMES[m][locale]).join(' · ')}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
