import Link from 'next/link';
import type { Metadata } from 'next';
import { BRAND_NAME, formatINR, type Locale, type PlatformSettings } from '@yagnika/shared';
import { getPlatformSettings } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { formatDateL } from '@/lib/i18n/format';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { LEGAL_UPDATED, legalDoc, type LegalCtx, type LegalPage } from '@/lib/legal/content';

export const POLICY_LINKS: { key: keyof Pick<Dictionary['legal'], 'terms' | 'privacy' | 'refund' | 'shipping' | 'deletion' | 'contact'>; href: string }[] = [
  { key: 'terms', href: '/terms' },
  { key: 'privacy', href: '/privacy' },
  { key: 'refund', href: '/refund-policy' },
  { key: 'shipping', href: '/shipping-policy' },
  { key: 'deletion', href: '/account-deletion' },
  { key: 'contact', href: '/contact' },
];

/** Support email from Admin → Settings; null until one is set (never a made-up address). */
export function supportEmail(s: Pick<PlatformSettings, 'support_email'> | null): string | null {
  return s?.support_email?.trim() || null;
}

/** Wording used inside policy / receipt text when no support email is set yet. */
const NO_EMAIL: Record<Locale, string> = {
  en: 'our support team (see the Contact page)',
  te: 'మా సహాయ బృందాన్ని (సంప్రదింపు పేజీ చూడండి)',
  hi: 'हमारी सहायता टीम (संपर्क पेज देखें)',
};

/** The support email, or a localized "contact us via the Contact page" phrase for running text. */
export function supportEmailText(s: Pick<PlatformSettings, 'support_email'> | null, locale: Locale): string {
  return supportEmail(s) ?? NO_EMAIL[locale];
}

export function legalContext(s: PlatformSettings, locale: Locale): LegalCtx {
  return {
    brand: BRAND_NAME[locale],
    legalName: s.legal_name?.trim() || BRAND_NAME.en,
    email: supportEmailText(s, locale),
    freeH: s.free_cancel_hours,
    lastH: s.last_minute_hours,
    latePct: s.late_cancel_fee_percent,
    lastPct: s.last_minute_fee_percent,
    deliveryFee: formatINR(s.delivery_fee),
    freeMin: formatINR(s.free_delivery_min),
    joiningFee: formatINR(s.priest_onboarding_fee),
    requestEmail: s.support_email?.trim() || null,
    commissionPct: s.commission_percent,
  };
}

export async function policyMetadata(page: LegalPage): Promise<Metadata> {
  const [{ locale }, settings] = await Promise.all([getI18n(), getPlatformSettings()]);
  const doc = legalDoc(page, locale, legalContext(settings, locale));
  return { title: doc.title, description: doc.intro };
}

/** "Last updated" line + the shared header used by every policy page. */
export function PolicyHeader({ t, locale, title, intro }: { t: Dictionary; locale: Locale; title: string; intro: string }) {
  return (
    <header className="card-arch px-6 pt-10 pb-6 sm:px-10">
      <p className="eyebrow">{t.legal.heading}</p>
      <h1 className="mt-1 text-3xl font-bold sm:text-4xl">{title}</h1>
      <p className="mt-2 text-sm text-muted">{t.legal.lastUpdated.replace('{date}', formatDateL(`${LEGAL_UPDATED}T12:00:00+05:30`, locale))}</p>
      <p className="mt-4 text-sandalwood-soft">{intro}</p>
    </header>
  );
}

/** Links to the other policy pages (bottom of each page). */
export function PolicyNav({ t, current }: { t: Dictionary; current: string }) {
  return (
    <nav aria-label={t.legal.heading} className="mt-10 border-t border-line pt-6">
      <ul className="flex flex-wrap gap-2">
        {POLICY_LINKS.map((l) => (
          <li key={l.href}>
            {l.href === current ? (
              <span className="chip" data-active="true" aria-current="page">
                {t.legal[l.key]}
              </span>
            ) : (
              <Link className="chip" href={l.href}>
                {t.legal[l.key]}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

export async function PolicyPage({ page, href }: { page: LegalPage; href: string }) {
  const [{ locale, t }, settings] = await Promise.all([getI18n(), getPlatformSettings()]);
  const doc = legalDoc(page, locale, legalContext(settings, locale));
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PolicyHeader t={t} locale={locale} title={doc.title} intro={doc.intro} />

      <nav aria-label={t.legal.onThisPage} className="mt-6 rounded-2xl border border-line bg-sand/40 px-5 py-4">
        <h2 className="text-sm font-bold tracking-widest text-sandalwood uppercase">{t.legal.onThisPage}</h2>
        <ol className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
          {doc.sections.map((s) => (
            <li key={s.id}>
              <a className="hover:text-saffron hover:underline" href={`#${s.id}`}>
                {s.h}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <article className="mt-8 space-y-8 leading-relaxed">
        {doc.sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-24">
            <h2 className="text-xl font-bold">{s.h}</h2>
            <div className="mt-2 space-y-3 text-sandalwood">
              {s.body.map((b, i) =>
                Array.isArray(b) ? (
                  <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-saffron">
                    {b.map((li, j) => (
                      <li key={j}>{li}</li>
                    ))}
                  </ul>
                ) : typeof b === 'string' ? (
                  <p key={i}>{b}</p>
                ) : (
                  <p key={i}>
                    {b.before}
                    <Link href={b.href} className="font-semibold text-saffron hover:underline">
                      {b.label}
                    </Link>
                    {b.after}
                  </p>
                ),
              )}
            </div>
          </section>
        ))}
      </article>

      <PolicyNav t={t} current={href} />
    </div>
  );
}
