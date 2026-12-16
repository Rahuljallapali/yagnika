import Link from 'next/link';
import { ArrowRight, BadgeCheck, CalendarClock, MapPinned, PackageCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { brand, localized, todayIST } from '@yagnika/shared';
import { getActivePoojas, getCategories, getPublicOffers } from '@/lib/data';
import { offersFor } from '@/lib/offers';
import { OfferCards } from '@/components/offers/OfferCards';
import { defaultLocation } from '@/lib/location';
import { getI18n } from '@/lib/i18n/server';
import { LogoMark } from '@/components/brand/Logo';
import { Mandala, Ornament, SectionHeading } from '@/components/brand/Ornament';
import { Diya } from '@/components/brand/Diya';
import { PanchangWidget } from '@/components/panchang/PanchangWidget';
import { YearPanchangam } from '@/components/panchang/YearPanchangam';
import { UpcomingFestivalBanner } from '@/components/panchang/UpcomingFestivalBanner';
import { PoojaCard } from '@/components/pooja/PoojaCard';

const nowMs = () => Date.now();

export default async function HomePage() {
  const { locale, t, plural } = await getI18n();
  // The landing page must always render: if the catalogue can't load, show the page with an empty
  // catalogue ("being prepared") instead of the error screen. The failure is still logged.
  const orEmpty = (what: string) => (e: unknown): never[] => {
    console.error(`Home: could not load ${what}`, e);
    return [];
  };
  const [poojas, categories, loc, allOffers] = await Promise.all([
    getActivePoojas().catch(orEmpty('poojas')),
    getCategories().catch(orEmpty('categories')),
    defaultLocation(t.panchang.newDelhi),
    getPublicOffers(),
  ]);
  const offers = offersFor(allOffers, null, null, nowMs()).slice(0, 6);
  const featured = poojas.slice(0, 6);
  const poojaLinks = poojas.map((p) => ({ slug: p.slug, name: localized(p, 'name', locale) }));
  const countByCategory = new Map<string, number>();
  for (const p of poojas) countByCategory.set(p.category_id, (countByCategory.get(p.category_id) ?? 0) + 1);

  const s = t.home.steps;
  const steps = [
    { Icon: Sparkles, title: s.chooseTitle, text: s.chooseText },
    { Icon: CalendarClock, title: s.muhuratTitle, text: s.muhuratText },
    { Icon: MapPinned, title: s.panditTitle, text: s.panditText },
    { Icon: ShieldCheck, title: s.trackTitle, text: s.trackText },
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-linear-to-b from-sand via-parchment to-parchment">
        <Mandala className="pointer-events-none absolute -top-48 left-1/2 h-[760px] w-[760px] -translate-x-1/2 opacity-[0.09] motion-safe:animate-[radar_240s_linear_infinite]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-20 md:pb-20">
          <div className="animate-rise">
            <p className="eyebrow">{t.home.eyebrow}</p>
            <h1 className="mt-3 text-4xl leading-tight font-bold text-balance sm:text-5xl">
              {t.home.heroTitle}
              <span className="text-saffron">.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-sandalwood-soft">{t.home.heroText}</p>
            <div className="mt-6 rounded-2xl border border-gold/40 bg-white/60 px-5 py-4">
              <p className="font-deva text-2xl text-vermilion" lang="sa">
                {brand.mantra}
              </p>
              <p className="mt-1 text-sm text-sandalwood-soft italic">
                {brand.mantraTransliteration} — {t.brand.mantraMeaning}
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/poojas" className="btn-primary">
                {t.home.bookPooja} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a href="#panchang" className="btn-outline">
                {t.home.todaysPanchang}
              </a>
            </div>
          </div>
          <div className="relative mx-auto flex aspect-square w-full max-w-sm items-center justify-center">
            <div className="absolute inset-6 rounded-full bg-[radial-gradient(circle,rgb(253_230_138/0.9),rgb(253_230_138/0)_70%)]" />
            <Mandala className="absolute inset-0 h-full w-full opacity-30" strokeClassName="stroke-gold" />
            <LogoMark size={240} className="relative drop-shadow-[0_12px_30px_rgba(234,88,12,0.35)]" />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <UpcomingFestivalBanner lat={loc.lat} lng={loc.lng} poojas={poojaLinks} />
      </div>

      {offers.length > 0 && (
        <div className="mx-auto max-w-6xl px-4 pt-10 sm:px-6">
          <OfferCards offers={offers} />
        </div>
      )}

      {/* Panchang */}
      <section id="panchang" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
        <SectionHeading eyebrow={t.home.panchangEyebrow} title={t.home.panchangTitle} subtitle={t.home.panchangSubtitle} />
        <div className="mt-6">
          <PanchangWidget isoDate={todayIST()} initialLocation={loc} poojas={poojaLinks} />
        </div>
        <div id="year" className="mt-12 scroll-mt-20">
          <YearPanchangam lat={loc.lat} lng={loc.lng} poojas={poojaLinks} />
        </div>
      </section>

      <Ornament className="mx-auto max-w-4xl px-4" />

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <SectionHeading eyebrow={t.home.ritualsEyebrow} title={t.home.ritualsTitle} />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => {
              const description = localized(c, 'description', locale);
              return (
                <Link
                  key={c.id}
                  href={`/poojas?category=${c.slug}`}
                  className="group rounded-t-[1.75rem] rounded-b-xl border border-line bg-white/70 px-4 pt-5 pb-4 transition hover:border-saffron hover:bg-sand/60"
                >
                  <span className="font-heading text-base font-bold text-sandalwood group-hover:text-vermilion">{localized(c, 'name', locale)}</span>
                  {description && <span className="mt-1 line-clamp-2 block text-xs text-sandalwood-soft">{description}</span>}
                  <span className="mt-2 block text-xs font-semibold text-gold-deep">{plural(countByCategory.get(c.id) ?? 0, t.common.poojas)}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Featured */}
      <section className="mandala-watermark mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow={t.home.featuredEyebrow} title={t.home.featuredTitle} />
          <Link href="/poojas" className="btn-ghost">
            {t.common.viewAll} <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        {featured.length === 0 ? (
          <p className="mt-6 text-sandalwood-soft">{t.home.catalogPreparing}</p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <PoojaCard
                key={p.id}
                pooja={p}
                categoryName={p.pooja_categories ? localized(p.pooja_categories, 'name', locale) : null}
                categorySlug={p.pooja_categories?.slug}
              />
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 bg-sand/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading align="center" eyebrow={t.home.howEyebrow} title={t.home.howTitle} />
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map(({ Icon, title, text }, i) => (
              <li key={title} className="card-arch px-5 pt-7 pb-5">
                <span className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-saffron text-white">
                    <Icon className="h-5 w-5" aria-hidden />
                  </span>
                  <span className="font-heading text-3xl font-bold text-gold/70">{i + 1}</span>
                </span>
                <h3 className="mt-4 text-lg font-bold">{title}</h3>
                <p className="mt-1 text-sm text-sandalwood-soft">{text}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10 grid gap-4 text-sm sm:grid-cols-3">
            <p className="flex items-center gap-2 text-sandalwood">
              <BadgeCheck className="h-5 w-5 shrink-0 text-success" aria-hidden /> {t.home.trustVerified}
            </p>
            <p className="flex items-center gap-2 text-sandalwood">
              <PackageCheck className="h-5 w-5 shrink-0 text-success" aria-hidden /> {t.home.trustSamagri}
            </p>
            <p className="flex items-center gap-2 text-sandalwood">
              <Diya size={22} /> {t.home.trustLive}
            </p>
          </div>
        </div>
      </section>

      {/* Become a Pandit */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="relative overflow-hidden rounded-t-[3rem] rounded-b-3xl bg-linear-to-br from-vermilion via-[#7f1616] to-sandalwood px-6 py-10 text-white sm:px-10">
          <Mandala className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 opacity-15" strokeClassName="stroke-sand-deep" />
          <div className="relative max-w-2xl">
            <p className="font-heading text-xs tracking-[0.25em] text-sand-deep uppercase">{t.home.panditEyebrow}</p>
            <h2 className="mt-2 text-3xl font-bold text-white">{t.home.panditTitle}</h2>
            <p className="mt-3 text-sand">{t.home.panditText}</p>
            <Link href="/login?next=/priest/onboarding" className="btn mt-6 bg-white text-vermilion hover:bg-sand">
              {t.nav.becomePandit} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
