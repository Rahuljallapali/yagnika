import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import {
  Cinzel,
  Noto_Sans_Devanagari,
  Noto_Sans_Telugu,
  Noto_Serif_Devanagari,
  Noto_Serif_Telugu,
  Playfair_Display,
  Plus_Jakarta_Sans,
} from 'next/font/google';
import { BRAND_NAME, brand, colors, LOCALE_TAGS } from '@yagnika/shared';
import { siteUrl } from '@/lib/env';
import { getI18n } from '@/lib/i18n/server';
import { I18nProvider } from '@/lib/i18n/client';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { SiteBanners } from '@/components/layout/SiteBanners';
import { NavigationDiya } from '@/components/layout/NavigationDiya';
import { ErrorReporter } from '@/components/layout/ErrorReporter';
import './globals.css';

const cinzel = Cinzel({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-cinzel', display: 'swap' });
const playfair = Playfair_Display({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-playfair', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
// Indic scripts: Cinzel / Plus Jakarta Sans have no Telugu or Devanagari glyphs. These are not
// preloaded — the browser fetches them (by unicode-range) only on pages that use the script.
const teluguSans = Noto_Sans_Telugu({ subsets: ['telugu'], variable: '--font-te-sans', display: 'swap', preload: false });
const teluguSerif = Noto_Serif_Telugu({ subsets: ['telugu'], variable: '--font-te-serif', display: 'swap', preload: false });
const devaSans = Noto_Sans_Devanagari({ subsets: ['devanagari'], variable: '--font-deva-sans', display: 'swap', preload: false });
const devaSerif = Noto_Serif_Devanagari({ subsets: ['devanagari'], variable: '--font-deva-serif', display: 'swap', preload: false });

export async function generateMetadata(): Promise<Metadata> {
  const { locale, t } = await getI18n();
  const name = BRAND_NAME[locale];
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: `${name} — ${t.meta.title}`, template: `%s · ${name}` },
    description: t.meta.description,
    applicationName: brand.name,
    keywords: ['pandit booking', 'pooja booking', 'griha pravesh', 'satyanarayana vratham', 'homam', 'panchangam', 'muhurat', 'vedic priest', 'పూజ', 'పురోహితులు', 'पूजा', 'पंडित'],
    openGraph: {
      type: 'website',
      siteName: brand.name,
      title: `${brand.name} (${brand.nameDevanagari}) — ${t.meta.title}`,
      description: t.meta.description,
      url: '/',
      locale: LOCALE_TAGS[locale].replace('-', '_'),
      alternateLocale: Object.values(LOCALE_TAGS)
        .filter((tag) => tag !== LOCALE_TAGS[locale])
        .map((tag) => tag.replace('-', '_')),
    },
    twitter: { card: 'summary_large_image', title: `${name} — ${t.meta.title}`, description: t.meta.description },
    formatDetection: { telephone: false },
  };
}

export const viewport: Viewport = {
  themeColor: colors.saffron,
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale, t } = await getI18n();
  const fonts = [cinzel, playfair, jakarta, teluguSans, teluguSerif, devaSans, devaSerif].map((f) => f.variable).join(' ');
  return (
    <html lang={LOCALE_TAGS[locale]} data-scroll-behavior="smooth" className={fonts}>
      <body className="flex min-h-dvh flex-col">
        <I18nProvider locale={locale} dict={t}>
          <Suspense fallback={null}>
            <NavigationDiya />
          </Suspense>
          <SiteHeader />
          <SiteBanners />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <ErrorReporter />
        </I18nProvider>
      </body>
    </html>
  );
}
