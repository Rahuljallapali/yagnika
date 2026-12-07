import Link from 'next/link';
import { brand } from '@yagnika/shared';
import { Logo } from '@/components/brand/Logo';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-sand/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <Logo size={44} showTagline />
          <p className="mt-4 font-deva text-lg text-vermilion">{brand.mantra}</p>
          <p className="text-sm text-sandalwood-soft italic">{brand.mantraMeaning}</p>
        </div>
        <div>
          <h2 className="font-heading text-sm font-bold tracking-widest uppercase">Devotees</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:text-saffron" href="/poojas">
                Browse poojas
              </Link>
            </li>
            <li>
              <Link className="hover:text-saffron" href="/user">
                My bookings
              </Link>
            </li>
            <li>
              <Link className="hover:text-saffron" href="/#panchang">
                Today&apos;s Panchang
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <h2 className="font-heading text-sm font-bold tracking-widest uppercase">Pandits</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link className="hover:text-saffron" href="/login?next=/priest/onboarding">
                Become a Pandit
              </Link>
            </li>
            <li>
              <Link className="hover:text-saffron" href="/priest">
                Leads radar
              </Link>
            </li>
            <li>
              <a className="hover:text-saffron" href={`mailto:${brand.supportEmail}`}>
                {brand.supportEmail}
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-line/70 py-4 text-center text-xs text-muted">
        © {new Date().getFullYear()} {brand.name} · {brand.tagline}
      </div>
    </footer>
  );
}
