import Link from 'next/link';
import { BRAND_NAME, brand } from '@yagnika/shared';
import { POLICY_LINKS, supportEmail } from '@/components/legal/PolicyPage';
import { getI18n } from '@/lib/i18n/server';
import { Logo } from '@/components/brand/Logo';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { Helpline } from '@/components/layout/Helpline';
import { getHelpline, getPlatformSettings } from '@/lib/data';

export async function SiteFooter() {
  const { locale, t } = await getI18n();
  const helpline = await getHelpline(locale);
  const settings = await getPlatformSettings().catch(() => null);
  const email = supportEmail(settings);
  // Registered business identity (admin → Settings → Business details), shown so visitors and
  // verifiers (e.g. Meta business verification) can match the site to the registered business.
  const legalName = settings?.legal_name?.trim() || null;
  const address = settings?.business_address?.trim().replace(/\s*\n+\s*/g, ', ') || null;
  const links = (items: [string, string][]) => (
    <ul className="mt-3 space-y-2 text-sm">
      {items.map(([href, label]) => (
        <li key={href}>
          <Link className="hover:text-saffron" href={href}>
            {label}
          </Link>
        </li>
      ))}
    </ul>
  );
  return (
    <footer className="mt-16 border-t border-line bg-sand/60">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo size={44} showTagline />
          <p className="mt-4 font-deva text-lg text-vermilion" lang="sa">
            {brand.mantra}
          </p>
          <p className="text-sm text-sandalwood-soft italic">{t.brand.mantraMeaning}</p>
          <div className="mt-4">
            <LanguageSwitcher />
          </div>
        </div>
        <div>
          <h2 className="font-heading text-sm font-bold tracking-widest uppercase">{t.footer.devotees}</h2>
          {links([
            ['/poojas', t.footer.browse],
            ['/user', t.footer.bookings],
            ['/user/orders', t.footer.orders],
            ['/panchangam', t.footer.panchang],
            ['/festivals', t.footer.festivals],
            ['/stotras', t.footer.stotras],
            ['/japa', t.footer.japa],
            ['/panchangam/jathakam', t.footer.jathakam],
            ['/panchangam/matching', t.footer.matching],
            ['/panchangam/muhurat', t.footer.muhurat],
          ])}
        </div>
        <div>
          <h2 className="font-heading text-sm font-bold tracking-widest uppercase">{t.footer.pandits}</h2>
          {links([
            ['/login?next=/priest/onboarding', t.footer.become],
            ['/priest', t.footer.radar],
          ])}
          {email && (
            <p className="mt-2 text-sm">
              <a className="hover:text-saffron" href={`mailto:${email}`}>
                {email}
              </a>
            </p>
          )}
          <Helpline info={helpline} variant="footer" className="mt-2" />
        </div>
        <div>
          <h2 className="font-heading text-sm font-bold tracking-widest uppercase">{t.legal.heading}</h2>
          {links(POLICY_LINKS.map((l) => [l.href, t.legal[l.key]] as [string, string]))}
        </div>
      </div>
      <div className="border-t border-line/70 px-4 py-4 text-center text-xs text-muted">
        <p>
          © {new Date().getFullYear()} {BRAND_NAME[locale]} · {t.brand.tagline}
        </p>
        {(legalName || address) && (
          <p className="mt-1">{[legalName, address].filter(Boolean).join(' · ')}</p>
        )}
      </div>
    </footer>
  );
}
