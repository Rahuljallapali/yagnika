import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Localised link-based pagination (server-rendered; keeps the other query params). */
export function PageLinks({
  basePath,
  params,
  page,
  pageSize,
  total,
  labels,
}: {
  basePath: string;
  params: Record<string, string | undefined>;
  page: number;
  pageSize: number;
  total: number;
  labels: { prev: string; next: string; showing: string };
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== 'page') q.set(k, v);
    if (p > 1) q.set('page', String(p));
    const s = q.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const from = (page - 1) * pageSize + 1;
  const to = Math.min(total, page * pageSize);
  const showing = labels.showing.replace('{from}', String(from)).replace('{to}', String(to)).replace('{total}', String(total));
  return (
    <nav aria-label="Pagination" className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted">{showing}</p>
      {pages > 1 && (
        <div className="flex gap-2">
          {page > 1 ? (
            <Link href={href(page - 1)} rel="prev" className="btn-outline btn-sm">
              <ChevronLeft className="h-4 w-4" aria-hidden /> {labels.prev}
            </Link>
          ) : null}
          {page < pages ? (
            <Link href={href(page + 1)} rel="next" className="btn-outline btn-sm">
              {labels.next} <ChevronRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : null}
        </div>
      )}
    </nav>
  );
}
