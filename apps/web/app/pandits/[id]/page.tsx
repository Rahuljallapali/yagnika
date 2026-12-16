import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, Languages, MapPin, MessageCircle, ScrollText, Star } from 'lucide-react';
import { localized, priestGallery, priestGalleryUrl, type PriestPublic, type Review } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/server';
import { getActivePoojas } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL } from '@/lib/i18n/format';
import { languageAlternates } from '@/lib/festivals';
import { siteUrl, supabaseConfig } from '@/lib/env';
import { PriestAvatar, RatingInline, VerifiedBadge } from '@/components/priest/PriestCard';
import { Stars } from '@/components/ui/Feedback';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type PublicReview = Pick<Review, 'id' | 'reviewer_name' | 'rating' | 'comment' | 'created_at'>;

/** A listed (approved, active) Pandit — priest_directory only holds those. */
const getPandit = cache(async (id: string): Promise<PriestPublic | null> => {
  if (!UUID_RE.test(id)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.from('priest_directory').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Could not load Pandit: ${error.message}`);
  return (data as PriestPublic | null) ?? null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const [priest, { locale, t, fmt }] = await Promise.all([getPandit(id), getI18n()]);
  if (!priest) return { title: t.priestCard.profileTitle, robots: { index: false } };
  const pc = t.priestCard;
  const title = fmt(pc.metaTitle, { name: priest.full_name, city: priest.base_city });
  const description = fmt(pc.metaDescription, { name: priest.full_name, city: priest.base_city, years: priest.years_experience, n: priest.completed_count });
  const gallery = priestGallery(priest);
  const image = priest.avatar_url ?? (gallery[0] ? priestGalleryUrl(supabaseConfig().url, gallery[0]) : undefined);
  return {
    title,
    description,
    openGraph: { title, description, type: 'profile', ...(image ? { images: [image] } : {}) },
    alternates: languageAlternates(`/pandits/${priest.id}`, locale),
  };
}

export default async function PanditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const priest = await getPandit(id);
  if (!priest) notFound();

  const supabase = await createClient();
  const [{ locale, t, fmt }, poojas, { data: ratingRows }, { data: reviewRows }] = await Promise.all([
    getI18n(),
    getActivePoojas().catch(() => []),
    // Hidden reviews are excluded here exactly as in the Pandit's rating (admins could otherwise see them).
    supabase.from('reviews').select('rating').eq('priest_id', priest.id).eq('is_hidden', false).limit(2000),
    supabase
      .from('reviews')
      .select('id, reviewer_name, rating, comment, created_at')
      .eq('priest_id', priest.id)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .limit(20),
  ]);
  const pc = t.priestCard;
  const reviews = (reviewRows ?? []) as PublicReview[];
  const ratings = ((ratingRows ?? []) as { rating: number }[]).map((r) => r.rating);
  const dist = [5, 4, 3, 2, 1].map((star) => ({ star, n: ratings.filter((r) => r === star).length }));
  const distMax = Math.max(1, ...dist.map((d) => d.n));

  const gallery = priestGallery(priest).map((path) => priestGalleryUrl(supabaseConfig().url, path));
  const specs = new Set(priest.specializations);
  const bookable = (specs.size ? poojas.filter((p) => specs.has(p.slug)) : poojas).slice(0, 8);
  const profileUrl = `${siteUrl()}/pandits/${priest.id}`;
  const whatsapp = `https://wa.me/?text=${encodeURIComponent(`${fmt(pc.shareText, { name: priest.full_name })} ${profileUrl}`)}`;
  const languages = priest.languages.map((l) => t.priestForm.languageNames[l] ?? l).join(', ');

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <Link href="/poojas" className="inline-flex items-center gap-1 text-sm font-semibold text-sandalwood-soft hover:text-saffron">
        <ChevronLeft className="h-4 w-4" aria-hidden /> {pc.backToPoojas}
      </Link>

      <header className="card-arch mt-4 flex flex-col gap-5 px-5 pt-8 pb-6 sm:flex-row sm:items-center sm:px-8">
        <PriestAvatar name={priest.full_name} url={priest.avatar_url} size={112} />
        <div className="min-w-0 flex-1">
          <p className="eyebrow">{pc.profileTitle}</p>
          <h1 className="mt-1 font-heading text-3xl font-bold text-sandalwood">{priest.full_name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <VerifiedBadge />
            <RatingInline avg={priest.rating_avg} count={priest.rating_count} />
            <span className="inline-flex items-center gap-1 text-sm text-sandalwood-soft">
              <MapPin className="h-3.5 w-3.5 text-saffron" aria-hidden /> {priest.base_city}
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href="#book" className="btn-primary btn-sm">
              {pc.bookCta}
            </a>
            <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
              <MessageCircle className="h-4 w-4" aria-hidden /> {pc.shareProfile}
            </a>
          </div>
        </div>
      </header>

      <dl className="mt-6 grid grid-cols-3 gap-3 text-center">
        {[
          [pc.yearsStat, priest.years_experience],
          [pc.poojasStat, priest.completed_count],
          [pc.reviewsStat, priest.rating_count],
        ].map(([label, value]) => (
          <div key={label} className="card flex flex-col-reverse px-2 py-4">
            <dt className="mt-1 text-xs text-sandalwood-soft">{label}</dt>
            <dd className="font-heading text-2xl font-bold text-saffron">{value}</dd>
          </div>
        ))}
      </dl>

      <section className="mt-8" aria-labelledby="about-h">
        <h2 id="about-h" className="sr-only">
          {pc.profileTitle}
        </h2>
        {priest.bio && <p className="font-display text-lg text-sandalwood italic">“{priest.bio}”</p>}
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          {(
            [
              [pc.fields.qualification, priest.vedic_qualification, ScrollText],
              [pc.fields.pathshala, priest.vedic_school, BookOpen],
              [pc.fields.languages, languages, Languages],
              [pc.fields.radius, fmt(t.common.km, { n: priest.service_radius_km }), MapPin],
              [pc.fields.gotra, priest.gotra, null],
            ] as const
          )
            .filter(([, v]) => v)
            .map(([k, v, Icon]) => (
              <div key={k} className="flex gap-2.5 rounded-xl bg-sand/60 px-3 py-2.5">
                {Icon && <Icon className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" aria-hidden />}
                <div>
                  <dt className="text-xs font-semibold tracking-wide text-gold-deep uppercase">{k}</dt>
                  <dd className="mt-0.5 text-sandalwood">{v}</dd>
                </div>
              </div>
            ))}
        </dl>
      </section>

      {gallery.length > 0 && (
        <section className="mt-10" aria-labelledby="photos-h">
          <h2 id="photos-h" className="text-xl font-bold">
            {pc.photos}
          </h2>
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {gallery.map((url) => (
              <li key={url} className="aspect-[4/3] overflow-hidden rounded-xl border border-line bg-sand">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={fmt(pc.photoAlt, { name: priest.full_name })} loading="lazy" className="h-full w-full object-cover transition hover:scale-[1.03]" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section id="book" className="mt-10 scroll-mt-24" aria-labelledby="book-h">
        <h2 id="book-h" className="text-xl font-bold">
          {fmt(pc.bookTitle, { name: priest.full_name })}
        </h2>
        <p className="mt-1 text-sm text-sandalwood-soft">{fmt(pc.bookHint, { name: priest.full_name })}</p>
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {bookable.map((p) => (
            <li key={p.id}>
              <Link
                href={`/user/book/${p.slug}?priest=${priest.id}`}
                className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/80 px-4 py-3 font-semibold text-sandalwood transition hover:border-saffron hover:text-saffron"
              >
                {localized(p, 'name', locale)}
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <Link href="/poojas" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-saffron hover:underline">
          {pc.allPoojasLink} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </section>

      <section className="mt-10" aria-labelledby="reviews-h">
        <h2 id="reviews-h" className="text-xl font-bold">
          {pc.reviews}
        </h2>
        {ratings.length > 0 ? (
          <div className="mt-3 flex flex-col gap-5 sm:flex-row">
            <div className="card flex shrink-0 flex-col items-center justify-center px-6 py-4 sm:w-44">
              <p className="font-heading text-4xl font-bold text-sandalwood">{Number(priest.rating_avg).toFixed(1)}</p>
              <Stars value={Number(priest.rating_avg)} size="md" className="mt-1" />
            </div>
            <ul className="flex-1 space-y-1.5" aria-label={pc.ratingSummary}>
              {dist.map(({ star, n }) => (
                <li key={star} className="flex items-center gap-2 text-sm">
                  <span className="inline-flex w-8 items-center gap-0.5 text-sandalwood-soft">
                    {star} <Star className="h-3 w-3 fill-gold text-gold" aria-hidden />
                  </span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-sand" aria-hidden>
                    <span className="block h-full rounded-full bg-gold" style={{ width: `${(n / distMax) * 100}%` }} />
                  </span>
                  <span className="w-8 text-right text-muted">{n}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">{pc.noReviews}</p>
        )}
        {reviews.length > 0 && (
          <ul className="mt-5 space-y-3">
            {reviews.map((r) => (
              <li key={r.id} className="rounded-xl border border-line bg-white/80 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sandalwood">{r.reviewer_name}</span>
                  <Stars value={r.rating} />
                </div>
                {r.comment && <p className="mt-1 text-sm text-ink/85">{r.comment}</p>}
                <p className="mt-1 text-xs text-muted">{formatDateL(r.created_at, locale)}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
