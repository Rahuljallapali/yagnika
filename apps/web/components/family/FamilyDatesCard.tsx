import Link from 'next/link';
import { ChevronRight, Users } from 'lucide-react';
import { familyLunarLabel, todayIST, upcomingFamilyDates, type FamilyDate, type Locale } from '@yagnika/shared';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { formatDayLongL } from '@/lib/i18n/format';
import { plural } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';

type Row = Pick<FamilyDate, 'id' | 'name' | 'kind' | 'lunar_month' | 'tithi'>;

/** Dashboard card: the next three family dates, or an invitation to add some. */
export function FamilyDatesCard({ rows, locale, F }: { rows: Row[]; locale: Locale; F: Dictionary['family'] }) {
  const next = upcomingFamilyDates(rows, todayIST()).slice(0, 3);
  const when = (n: number) => (n === 0 ? F.today : n === 1 ? F.tomorrow : plural(locale, n, F.inDays));
  return (
    <section aria-labelledby="family-card-h" className="card px-5 py-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="family-card-h" className="flex items-center gap-2 text-base font-bold">
          <Users className="h-4 w-4 text-saffron" aria-hidden /> {F.dashboardTitle}
        </h2>
        <Link href="/user/family" className="text-xs font-semibold text-saffron hover:underline">
          {next.length ? F.dashboardAll : F.add}
        </Link>
      </div>
      {next.length === 0 ? (
        <p className="mt-2 text-sm text-muted">{F.dashboardEmpty}</p>
      ) : (
        <ul className="mt-2 divide-y divide-dashed divide-line">
          {next.map(({ row, date, inDays }) => (
            <li key={row.id}>
              <Link href="/user/family" className="group flex items-center gap-2 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-sandalwood group-hover:text-vermilion">
                    {row.name} · {F.kindShort[row.kind]}
                  </span>
                  <span className="block text-xs text-muted">
                    {formatDayLongL(date, locale)} · <span className={cn(inDays <= 7 && 'font-semibold text-saffron')}>{when(inDays)}</span>
                  </span>
                  <span className="block truncate text-xs text-muted">{familyLunarLabel(row, locale)}</span>
                </span>
                <ChevronRight className="h-4 w-4 text-muted" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
