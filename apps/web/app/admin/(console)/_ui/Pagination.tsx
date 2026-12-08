import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Link-based pagination for admin list pages (keeps the current filters in the query string). */
export function Pagination({
  basePath,
  params,
  page,
  pageSize,
  total,
}: {
  basePath: string;
  /** Current search params (the `page` key is replaced) */
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return total > 0 ? <p className="mt-3 text-xs text-muted">{total} total</p> : null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== 'page') q.set(k, v);
    if (p > 1) q.set('page', String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted">
        {from}–{to} of {total}
      </p>
      <div className="flex items-center gap-2">
        {page > 1 ? (
          <Link href={href(page - 1)} className="btn-outline btn-sm" rel="prev">
            <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
          </Link>
        ) : (
          <span className="btn-outline btn-sm pointer-events-none opacity-50" aria-disabled="true">
            <ChevronLeft className="h-4 w-4" aria-hidden /> Previous
          </span>
        )}
        <span className="px-1 text-muted">
          Page {page} of {pages}
        </span>
        {page < pages ? (
          <Link href={href(page + 1)} className="btn-outline btn-sm" rel="next">
            Next <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <span className="btn-outline btn-sm pointer-events-none opacity-50" aria-disabled="true">
            Next <ChevronRight className="h-4 w-4" aria-hidden />
          </span>
        )}
      </div>
    </nav>
  );
}

/** Parses `?page=` (1-based). */
export const pageParam = (v: string | undefined) => Math.max(1, Math.min(10000, Math.floor(Number(v)) || 1));

/** Removes characters that would break a PostgREST `or=(…)` filter. */
export const searchTerm = (v: string | undefined) => (v ?? '').trim().replace(/[%,()*\\"]/g, ' ').replace(/\s+/g, ' ').slice(0, 80);

/** "YYYY-MM-DD" (IST day) → ISO instant at the start / end of that day, or null. */
export function istDayStart(d: string | undefined): string | null {
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(`${d}T00:00:00+05:30`).toISOString() : null;
}
export function istDayEnd(d: string | undefined): string | null {
  return d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(new Date(`${d}T00:00:00+05:30`).getTime() + 86400000).toISOString() : null;
}
