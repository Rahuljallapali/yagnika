import type { Metadata } from 'next';
import { Building2, Mail, MessageCircle, Phone, PhoneCall, ShieldCheck, Users } from 'lucide-react';
import { BRAND_NAME, telLink, whatsappLink } from '@yagnika/shared';
import { getHelpline, getPlatformSettings } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { displayPhone } from '@/lib/phone';
import { CONTACT } from '@/lib/legal/content';
import { PolicyHeader, PolicyNav, supportEmail, supportEmailText } from '@/components/legal/PolicyPage';

export async function generateMetadata(): Promise<Metadata> {
  const [{ locale }, settings] = await Promise.all([getI18n(), getPlatformSettings()]);
  const c = CONTACT[locale]({ email: supportEmailText(settings, locale) });
  return { title: c.title, description: c.intro };
}

export default async function ContactPage() {
  const [{ locale, t, fmt }, settings] = await Promise.all([getI18n(), getPlatformSettings()]);
  const helpline = await getHelpline(locale);
  const email = supportEmail(settings);
  const c = CONTACT[locale]({ email: supportEmailText(settings, locale) });
  const legalName = settings.legal_name?.trim() || BRAND_NAME.en;
  const address = settings.business_address?.trim();
  const gstin = settings.gstin?.trim();

  const card = 'card p-5';
  const head = (Icon: typeof Phone, label: string) => (
    <h2 className="flex items-center gap-2 text-lg font-bold">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-saffron/10 text-saffron">
        <Icon className="h-4 w-4" aria-hidden />
      </span>
      {label}
    </h2>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <PolicyHeader t={t} locale={locale} title={c.title} intro={c.intro} />

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {helpline && (
          <section className={card}>
            {head(PhoneCall, c.helpline)}
            <p className="mt-2 text-sm text-sandalwood-soft">{c.helplineText}</p>
            <p className="mt-3 text-xl font-bold tracking-wide">
              <a href={telLink(helpline.phone)} className="hover:text-saffron">
                {displayPhone(helpline.phone)}
              </a>
            </p>
            {helpline.hours && <p className="text-sm text-muted">{fmt(c.hours, { hours: helpline.hours })}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <a href={telLink(helpline.phone)} className="btn-primary btn-sm">
                <Phone className="h-4 w-4" aria-hidden /> {c.call}
              </a>
              {helpline.whatsapp && (
                <a href={whatsappLink(helpline.phone, t.helpline.waMessage)} target="_blank" rel="noopener noreferrer" className="btn-outline btn-sm">
                  <MessageCircle className="h-4 w-4" aria-hidden /> {c.whatsapp}
                </a>
              )}
            </div>
          </section>
        )}

        {email && (
          <section className={card}>
            {head(Mail, c.email)}
            <p className="mt-2 text-sm text-sandalwood-soft">{c.emailText}</p>
            <p className="mt-3 font-semibold break-all">
              <a href={`mailto:${email}`} className="text-saffron hover:underline">
                {email}
              </a>
            </p>
          </section>
        )}

        <section className={card}>
          {head(Building2, c.office)}
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted">{c.legalName}</dt>
              <dd className="font-semibold">{legalName}</dd>
            </div>
            {address && (
              <div>
                <dt className="text-muted">{c.address}</dt>
                <dd className="whitespace-pre-line">{address}</dd>
              </div>
            )}
            {gstin && (
              <div>
                <dt className="text-muted">{c.gstin}</dt>
                <dd className="font-mono">{gstin}</dd>
              </div>
            )}
          </dl>
        </section>

        <section className={card}>
          {head(ShieldCheck, c.grievance)}
          <p className="mt-2 text-sm text-sandalwood-soft">{c.grievanceText}</p>
        </section>

        <section className={card}>
          {head(Users, c.pandits)}
          <p className="mt-2 text-sm text-sandalwood-soft">{c.panditsText}</p>
        </section>

        <section className={card}>
          <h2 className="text-lg font-bold">{c.response}</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-sandalwood-soft marker:text-saffron">
            {c.responseItems.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>

      <PolicyNav t={t} current="/contact" />
    </div>
  );
}
