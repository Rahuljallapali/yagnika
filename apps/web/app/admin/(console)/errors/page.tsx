import type { Metadata } from 'next';
import Link from 'next/link';
import { formatDateTimeIST, timeAgo } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { SectionHeading } from '@/components/brand/Ornament';
import { StatusBadge } from '@/components/ui/Feedback';
import { ResolveErrorButton } from './ResolveErrorButton';

export const metadata: Metadata = { title: 'Errors' };

type Row = {
  id: string;
  source: 'web' | 'app' | 'server';
  message: string;
  stack: string | null;
  url: string | null;
  user_id: string | null;
  release: string | null;
  user_agent: string | null;
  count: number;
  first_seen_at: string;
  last_seen_at: string;
  resolved_at: string | null;
};

const SOURCE_LABEL: Record<Row['source'], string> = { web: 'Website (browser)', server: 'Website (server)', app: 'App' };

/** Unexpected errors reported by the website and the app, grouped; kept 30 days after last seen. */
export default async function ErrorsPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const all = show === 'all';
  const { supabase } = await requireRole(['ADMIN'], '/admin/errors');
  let q = supabase.from('app_errors').select('*').order('last_seen_at', { ascending: false }).limit(300);
  if (!all) q = q.is('resolved_at', null);
  const { data, error } = await q;
  if (error) throw new Error(`Could not load errors: ${error.message}`);
  const rows = (data ?? []) as Row[];

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Errors"
        subtitle="Unexpected errors from the website and the app. Repeats are grouped. Mark one fixed after a fix is released; it reopens if it happens again. Kept for 30 days."
      />
      <div className="mt-4 flex gap-2 text-sm">
        <Link href="/admin/errors" className={cn('btn-sm', all ? 'btn-ghost' : 'btn-secondary')}>
          Open ({all ? '…' : rows.length})
        </Link>
        <Link href="/admin/errors?show=all" className={cn('btn-sm', all ? 'btn-secondary' : 'btn-ghost')}>
          All, including fixed
        </Link>
      </div>

      {rows.length === 0 ? (
        <p className="card mt-6 px-5 py-8 text-center text-sm text-muted">No errors{all ? '' : ' waiting'} — all quiet.</p>
      ) : (
        <ul className="mt-6 space-y-3">
          {rows.map((r) => (
            <li key={r.id} className="card px-5 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
                    <StatusBadge tone={r.source === 'server' ? 'cancelled' : r.source === 'app' ? 'active' : 'waiting'}>{SOURCE_LABEL[r.source]}</StatusBadge>
                    <span>
                      {r.count}× · last {timeAgo(r.last_seen_at)} · first {formatDateTimeIST(r.first_seen_at)}
                    </span>
                    {r.release && <span className="font-mono">{r.release}</span>}
                    {r.resolved_at && <StatusBadge tone="done">Fixed {formatDateTimeIST(r.resolved_at)}</StatusBadge>}
                  </p>
                  <p className="mt-1 font-semibold break-words text-sandalwood">{r.message}</p>
                  {r.url && <p className="mt-0.5 font-mono text-xs break-all text-sandalwood-soft">{r.url}</p>}
                  {r.user_id && <p className="text-xs text-muted">Last seen by a signed-in user ({r.user_id.slice(0, 8)})</p>}
                  {(r.stack || r.user_agent) && (
                    <details className="mt-2 text-xs">
                      <summary className="cursor-pointer text-muted">Details</summary>
                      {r.user_agent && <p className="mt-1 text-muted">{r.user_agent}</p>}
                      {r.stack && <pre className="mt-1 max-h-64 overflow-auto rounded-lg bg-sand/60 p-2 whitespace-pre-wrap">{r.stack}</pre>}
                    </details>
                  )}
                </div>
                <ResolveErrorButton id={r.id} resolved={!!r.resolved_at} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
