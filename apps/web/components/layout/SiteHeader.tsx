import Link from 'next/link';
import { getSession } from '@/lib/auth';
import { Logo } from '@/components/brand/Logo';
import { NavMenu, type NavLink } from '@/components/layout/NavMenu';

function linksFor(role: string | null | undefined): NavLink[] {
  const base: NavLink[] = [{ href: '/poojas', label: 'Poojas' }];
  switch (role) {
    case 'USER':
      return [...base, { href: '/user', label: 'My Bookings' }, { href: '/user/orders', label: 'My Orders' }, { href: '/user/profile', label: 'Profile' }];
    case 'PRIEST':
      return [
        { href: '/priest', label: 'Leads' },
        { href: '/priest/jobs', label: 'My Jobs' },
        { href: '/priest/profile', label: 'Profile' },
      ];
    case 'ADMIN':
      return [...base, { href: '/admin', label: 'Admin' }, { href: '/user', label: 'Bookings' }, { href: '/user/orders', label: 'Orders' }];
    default:
      return [...base, { href: '/#how-it-works', label: 'How it works' }, { href: '/login?next=/priest/onboarding', label: 'Become a Pandit' }];
  }
}

export async function SiteHeader() {
  let signedIn = false;
  let role: string | null = null;
  let name: string | null = null;
  try {
    const { user, profile } = await getSession();
    signedIn = !!user;
    role = profile?.role ?? null;
    name = profile?.full_name ?? user?.email ?? user?.phone ?? null;
  } catch {
    // Supabase unreachable or not configured — render the public header.
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-parchment/90 backdrop-blur supports-[backdrop-filter]:bg-parchment/75">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label="Yagnika home" className="rounded-lg">
          <Logo size={38} />
        </Link>
        <NavMenu links={linksFor(role)} signedIn={signedIn} name={name} needsRole={signedIn && !role} />
      </div>
    </header>
  );
}
