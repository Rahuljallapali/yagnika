import Link from 'next/link';
import { ArrowRight, BadgeCheck, CalendarClock, MapPinned, PackageCheck, ShieldCheck, Sparkles } from 'lucide-react';
import { brand, todayIST } from '@yagnika/shared';
import { getActivePoojas, getCategories } from '@/lib/data';
import { defaultLocation } from '@/lib/location';
import { LogoMark } from '@/components/brand/Logo';
import { Mandala, Ornament, SectionHeading } from '@/components/brand/Ornament';
import { Diya } from '@/components/brand/Diya';
import { PanchangWidget } from '@/components/panchang/PanchangWidget';
import { PoojaCard } from '@/components/pooja/PoojaCard';

const STEPS = [
  { Icon: Sparkles, title: 'Choose your pooja', text: 'Browse rituals with their meaning, duration, Dakshina and a complete Samagri checklist.' },
  { Icon: CalendarClock, title: 'Pick a muhurat', text: 'Slots are computed from the day’s Panchang — Rahu Kaal is avoided, Abhijit Muhurat is highlighted.' },
  { Icon: MapPinned, title: 'Get a verified Pandit', text: 'Auto-assign the best-rated Pandit nearby, or browse profiles with exact distance, shakha and languages.' },
  { Icon: ShieldCheck, title: 'Track it live', text: 'Follow the Pandit from acceptance to arrival. A 4-digit OTP confirms it’s really them at your door.' },
];

export default async function HomePage() {
  const [poojas, categories, loc] = await Promise.all([getActivePoojas(), getCategories(), defaultLocation()]);
  const featured = poojas.slice(0, 6);
  const countByCategory = new Map<string, number>();
  for (const p of poojas) countByCategory.set(p.category_id, (countByCategory.get(p.category_id) ?? 0) + 1);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-linear-to-b from-sand via-parchment to-parchment">
        <Mandala className="pointer-events-none absolute -top-48 left-1/2 h-[760px] w-[760px] -translate-x-1/2 opacity-[0.09] motion-safe:animate-[radar_240s_linear_infinite]" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-12 pb-14 sm:px-6 md:grid-cols-[1.1fr_1fr] md:pt-20 md:pb-20">
          <div className="animate-rise">
            <p className="eyebrow">Vedic rituals · Verified Pandits · At your home</p>
            <h1 className="mt-3 text-4xl leading-tight font-bold text-balance sm:text-5xl">
              {brand.tagline.replace('.', '')}
              <span className="text-saffron">.</span>
            </h1>
            <p className="mt-4 max-w-xl text-lg text-sandalwood-soft">
              Book a learned Pandit for Griha Pravesh, Satyanarayana Katha, Homams and Abhishekams — with muhurats drawn from today’s
              Panchang and every item of Samagri accounted for.
            </p>
            <div className="mt-6 rounded-2xl border border-gold/40 bg-white/60 px-5 py-4">
              <p className="font-deva text-2xl text-vermilion">{brand.mantra}</p>
              <p className="mt-1 text-sm text-sandalwood-soft italic">
                {brand.mantraTransliteration} — {brand.mantraMeaning}
              </p>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/poojas" className="btn-primary">
                Book a Pooja <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
              <a href="#panchang" className="btn-outline">
                Today’s Panchang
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

      {/* Panchang */}
      <section id="panchang" className="mx-auto max-w-6xl scroll-mt-20 px-4 py-12 sm:px-6">
        <SectionHeading eyebrow="Panchang" title="The day, as the rishis read it" subtitle="Tithi, Nakshatra, Yoga and Karana at sunrise, with today’s auspicious and inauspicious windows." />
        <div className="mt-6">
          <PanchangWidget isoDate={todayIST()} initialLocation={loc} poojas={poojas.map((p) => ({ slug: p.slug, name: p.name }))} />
        </div>
      </section>

      <Ornament className="mx-auto max-w-4xl px-4" />

      {/* Categories */}
      {categories.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
          <SectionHeading eyebrow="Rituals" title="Explore by tradition" />
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/poojas?category=${c.slug}`}
                className="group rounded-t-[1.75rem] rounded-b-xl border border-line bg-white/70 px-4 pt-5 pb-4 transition hover:border-saffron hover:bg-sand/60"
              >
                <span className="font-heading text-base font-bold text-sandalwood group-hover:text-vermilion">{c.name}</span>
                {c.description && <span className="mt-1 line-clamp-2 block text-xs text-sandalwood-soft">{c.description}</span>}
                <span className="mt-2 block text-xs font-semibold text-gold-deep">
                  {countByCategory.get(c.id) ?? 0} {(countByCategory.get(c.id) ?? 0) === 1 ? 'pooja' : 'poojas'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Featured */}
      <section className="mandala-watermark mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading eyebrow="Most booked" title="Featured poojas" />
          <Link href="/poojas" className="btn-ghost">
            View all <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        {featured.length === 0 ? (
          <p className="mt-6 text-sandalwood-soft">The catalogue is being prepared. Please check back shortly.</p>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p) => (
              <PoojaCard key={p.id} pooja={p} categoryName={p.pooja_categories?.name} />
            ))}
          </div>
        )}
      </section>

      {/* How it works */}
      <section id="how-it-works" className="scroll-mt-20 bg-sand/60 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <SectionHeading align="center" eyebrow="How it works" title="From sankalpa to purnahuti" />
          <ol className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ Icon, title, text }, i) => (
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
              <BadgeCheck className="h-5 w-5 text-success" aria-hidden /> Every Pandit’s ID and Vedic training is verified
            </p>
            <p className="flex items-center gap-2 text-sandalwood">
              <PackageCheck className="h-5 w-5 text-success" aria-hidden /> Arrange Samagri yourself, or have a full kit brought
            </p>
            <p className="flex items-center gap-2 text-sandalwood">
              <Diya size={22} /> Live status, chat and secure Dakshina payments
            </p>
          </div>
        </div>
      </section>

      {/* Become a Pandit */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="relative overflow-hidden rounded-t-[3rem] rounded-b-3xl bg-linear-to-br from-vermilion via-[#7f1616] to-sandalwood px-6 py-10 text-white sm:px-10">
          <Mandala className="pointer-events-none absolute -right-24 -bottom-24 h-96 w-96 opacity-15" strokeClassName="stroke-sand-deep" />
          <div className="relative max-w-2xl">
            <p className="font-heading text-xs tracking-[0.25em] text-sand-deep uppercase">For Pandits</p>
            <h2 className="mt-2 text-3xl font-bold text-white">Serve more families, on your terms</h2>
            <p className="mt-3 text-sand">
              Receive nearby pooja requests in real time, choose your own service radius and schedule, and receive Dakshina digitally.
              A one-time verification fee activates your account after our team reviews your credentials.
            </p>
            <Link href="/login?next=/priest/onboarding" className="btn mt-6 bg-white text-vermilion hover:bg-sand">
              Become a Pandit <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
