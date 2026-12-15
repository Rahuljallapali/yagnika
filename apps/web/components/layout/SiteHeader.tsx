import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { getI18n } from '@/lib/i18n/server';
import type { Dictionary } from '@/lib/i18n/dictionaries';
import { Logo } from '@/components/brand/Logo';
import { NavMenu, type NavLink } from '@/components/layout/NavMenu';

function linksFor(role: string | null | undefined, n: Dictionary['nav'], supportUnread: number): NavLink[] {
  const base: NavLink[] = [{ href: '/poojas', label: n.poojas }, { href: '/panchangam', label: n.panchangam }, { href: '/stotras', label: n.stotras }];
  const support: NavLink = { href: '/support', label: n.support, badge: supportUnread };
  switch (role) {
    case 'USER':
      return [
        ...base,
        { href: '/user', label: n.myBookings },
        { href: '/user/history', label: n.history },
        { href: '/user/orders', label: n.myOrders },
        { href: '/user/profile', label: n.profile },
        support,
      ];
    case 'PRIEST':
      return [
        { href: '/priest', label: n.leads },
        { href: '/priest/jobs', label: n.myJobs },
        { href: '/priest/earnings', label: n.earnings },
        { href: '/priest/profile', label: n.profile },
        support,
      ];
    case 'ADMIN':
      return [...base, { href: '/admin', label: n.admin }, { href: '/user', label: n.bookings }, { href: '/user/orders', label: n.orders }];
    default:
      return [...base, { href: '/#how-it-works', label: n.howItWorks }, { href: '/login?next=/priest/onboarding', label: n.becomePandit }];
  }
}

export async function SiteHeader() {
  const { t } = await getI18n();
  let signedIn = false;
  let role: string | null = null;
  let name: string | null = null;
  let supportUnread = 0;
  try {
    const { supabase, user, profile } = await getSession();
    signedIn = !!user;
    role = profile?.role ?? null;
    name = profile?.full_name ?? user?.email ?? user?.phone ?? null;
    if (role === 'USER' || role === 'PRIEST') {
      const { data } = await supabase.rpc('support_unread_count');
      supportUnread = typeof data === 'number' ? data : 0;
    }
  } catch {
    // Supabase unreachable or not configured — render the public header.
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-parchment/90 backdrop-blur supports-[backdrop-filter]:bg-parchment/75">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        {t.nav.skip}
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" aria-label={t.nav.home} className="shrink-0 rounded-lg">
          <Logo size={38} />
        </Link>
        <NavMenu links={linksFor(role, t.nav, supportUnread)} signedIn={signedIn} name={name} needsRole={signedIn && !role} />
      </div>
    </header>
  );
}
