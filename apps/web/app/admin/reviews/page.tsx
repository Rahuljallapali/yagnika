import type { Metadata } from 'next';
import Link from 'next/link';
import type { Review } from '@yagnika/shared';
import { requireRole } from '@/lib/auth';
import { SectionHeading } from '@/components/brand/Ornament';
import { pageParam, Pagination, searchTerm } from '../_ui/Pagination';
import { ReviewModeration, type AdminReviewRow } from './ReviewModeration';

export const metadata: Metadata = { title: 'Reviews' };

const PAGE_SIZE = 30;
type SP = { hidden?: string; rating?: string; q?: string; id?: string; page?: string };

export default async function AdminReviewsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { supabase } = await requireRole(['ADMIN'], '/admin/reviews');
  const page = pageParam(sp.page);
  const q = searchTerm(sp.q);

  let query = supabase
    .from('reviews')
    .select('*, priests(id, full_name), bookings(id, booking_code)', { count: 'exact' })
    .order('created_at', { ascending: false });
  if (sp.id && /^[0-9a-f-]{36}$/i.test(sp.id)) query = query.eq('id', sp.id);
  if (sp.hidden === 'yes') query = query.eq('is_hidden', true);
  if (sp.hidden === 'no') query = query.eq('is_hidden', false);
  const rating = Number(sp.rating);
  if (Number.isInteger(rating) && rating >= 1 && rating <= 5) query = query.eq('rating', rating);
  if (q) query = query.or(`comment.ilike.%${q}%,reviewer_name.ilike.%${q}%`);
  query = query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const { data, error, count } = await query;
  if (error) throw new Error(`Could not load reviews: ${error.message}`);

  return (
    <div>
      <SectionHeading
        as="h1"
        eyebrow="Admin"
        title="Reviews"
        subtitle="Hide reviews that are abusive, off-topic or share contact details. Hidden reviews are not shown publicly and don’t count towards the Pandit’s rating."
      />
      <form method="get" className="card mt-6 grid gap-3 p-4 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <div>
          <label htmlFor="r-q" className="label">
            Search
          </label>
          <input id="r-q" name="q" defaultValue={sp.q ?? ''} className="input" placeholder="Comment or reviewer name" />
        </div>
        <div>
          <label htmlFor="r-h" className="label">
            Visibility
          </label>
          <select id="r-h" name="hidden" defaultValue={sp.hidden ?? ''} className="input">
            <option value="">All</option>
            <option value="no">Visible</option>
            <option value="yes">Hidden</option>
          </select>
        </div>
        <div>
          <label htmlFor="r-r" className="label">
            Rating
          </label>
          <select id="r-r" name="rating" defaultValue={sp.rating ?? ''} className="input">
            <option value="">Any</option>
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} star{n === 1 ? '' : 's'}
              </option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <button type="submit" className="btn-primary">
            Apply
          </button>
          <Link href="/admin/reviews" className="btn-ghost">
            Reset
          </Link>
        </div>
      </form>
      <ReviewModeration reviews={(data ?? []) as (Review & AdminReviewRow)[]} />
      <Pagination basePath="/admin/reviews" params={sp} page={page} pageSize={PAGE_SIZE} total={count ?? 0} />
    </div>
  );
}
