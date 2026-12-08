import Link from 'next/link';
import { CalendarRange } from 'lucide-react';
import { PRESETS, type ResolvedRange } from './range';

/** Date-range presets + custom dates + bucket, as plain links / a GET form (server-rendered). */
export function RangeControls({ basePath, range, showBucket = true, extra = {} }: { basePath: string; range: ResolvedRange; showBucket?: boolean; extra?: Record<string, string> }) {
  const href = (preset: string) => {
    const q = new URLSearchParams({ ...extra, range: preset });
    return `${basePath}?${q}`;
  };
  return (
    <div className="card mt-6 space-y-3 p-4">
      <nav aria-label="Date range" className="flex flex-wrap items-center gap-2">
        <CalendarRange className="h-4 w-4 text-gold-deep" aria-hidden />
        {PRESETS.filter((p) => p.v !== 'custom').map((p) => (
          <Link key={p.v} href={href(p.v)} className="chip text-xs" data-active={range.preset === p.v} aria-current={range.preset === p.v ? 'page' : undefined}>
            {p.l}
          </Link>
        ))}
        <span className="ml-auto text-sm font-semibold text-sandalwood">{range.label}</span>
      </nav>
      <form method="get" className="flex flex-wrap items-end gap-3">
        {Object.entries(extra).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <input type="hidden" name="range" value="custom" />
        <div>
          <label htmlFor="rg-from" className="label">
            From
          </label>
          <input id="rg-from" type="date" name="from" defaultValue={range.from} className="input" />
        </div>
        <div>
          <label htmlFor="rg-to" className="label">
            To
          </label>
          <input id="rg-to" type="date" name="to" defaultValue={range.to} className="input" />
        </div>
        {showBucket && (
          <div>
            <label htmlFor="rg-bucket" className="label">
              Group by
            </label>
            <select id="rg-bucket" name="bucket" defaultValue={range.bucket} className="input">
              <option value="day">Day</option>
              <option value="week">Week</option>
              <option value="month">Month</option>
            </select>
          </div>
        )}
        <button type="submit" className="btn-primary">
          Apply
        </button>
      </form>
    </div>
  );
}
