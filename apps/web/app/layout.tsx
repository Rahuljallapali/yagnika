import type { Metadata, Viewport } from 'next';
import { Cinzel, Noto_Serif_Devanagari, Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import { brand, colors } from '@yagnika/shared';
import { siteUrl } from '@/lib/env';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import './globals.css';

const cinzel = Cinzel({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--font-cinzel', display: 'swap' });
const playfair = Playfair_Display({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-playfair', display: 'swap' });
const jakarta = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-jakarta', display: 'swap' });
const devanagari = Noto_Serif_Devanagari({ subsets: ['devanagari'], weight: ['400', '600', '700'], variable: '--font-deva-serif', display: 'swap' });

const description =
  'Book verified Vedic Pandits for Griha Pravesh, Satyanarayana Puja, Ganapati Homam, Rudrabhishekam and more — with live Panchang, muhurat-aware scheduling and complete Samagri.';

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: `${brand.name} — ${brand.tagline}`,
    template: `%s · ${brand.name}`,
  },
  description,
  applicationName: brand.name,
  keywords: ['pandit booking', 'pooja booking', 'griha pravesh', 'satyanarayana puja', 'homam', 'panchang', 'muhurat', 'vedic priest'],
  openGraph: {
    type: 'website',
    siteName: brand.name,
    title: `${brand.name} (${brand.nameDevanagari}) — ${brand.tagline}`,
    description,
    url: '/',
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${brand.name} — ${brand.tagline}`,
    description,
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: colors.saffron,
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" className={`${cinzel.variable} ${playfair.variable} ${jakarta.variable} ${devanagari.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main id="main" className="flex-1">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
