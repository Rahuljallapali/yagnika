'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { LogIn, LogOut, Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n/client';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { forgetPushToken, storedPushToken } from '@/lib/push/browser';

export interface NavLink {
  href: string;
  label: string;
  /** Unread count shown as a small badge (0 = none) */
  badge?: number;
}

function isActive(pathname: string, href: string) {
  const path = href.split('#')[0].split('?')[0];
  if (!path || path === '/') return false;
  if (['/user', '/priest', '/admin'].includes(path)) return pathname === path;
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function NavMenu({ links, signedIn, name, needsRole }: { links: NavLink[]; signedIn: boolean; name: string | null; needsRole: boolean }) {
  const pathname = usePathname();
  const { t } = useI18n();
  // The menu is open only for the path it was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (fn: (v: boolean) => boolean) => setOpenOn(fn(open) ? pathname : null);

  const signOut = (
    <form
      action="/auth/signout"
      method="post"
      onSubmit={(e) => {
        // This browser's notifications stop with the session (the next person won't get them).
        const input = e.currentTarget.elements.namedItem('push_token') as HTMLInputElement | null;
        if (input) input.value = storedPushToken() ?? '';
        forgetPushToken();
      }}
    >
      <input type="hidden" name="push_token" defaultValue="" />
      <button type="submit" className="btn-ghost btn-sm">
        <LogOut className="h-4 w-4" aria-hidden /> {t.nav.signOut}
      </button>
    </form>
  );

  return (
    <>
      <nav aria-label={t.nav.main} className="hidden items-center gap-1 lg:flex">
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            aria-current={isActive(pathname, l.href) ? 'page' : undefined}
            className={cn(
              'rounded-full px-3.5 py-2 text-sm font-semibold text-sandalwood-soft transition hover:bg-sand hover:text-sandalwood',
              isActive(pathname, l.href) && 'bg-sand text-vermilion',
            )}
          >
            {l.label}
            {!!l.badge && (
              <span className="ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full bg-vermilion px-1.5 text-[11px] font-bold text-white" aria-label={`(${l.badge})`}>
                {l.badge}
              </span>
            )}
          </Link>
        ))}
        {needsRole && (
          <Link href="/onboarding/role" className="rounded-full px-3.5 py-2 text-sm font-semibold text-saffron hover:bg-sand">
            {t.nav.finishSetup}
          </Link>
        )}
        <LanguageSwitcher compact className="ml-1" />
        <span className="mx-2 h-6 w-px bg-line" aria-hidden />
        {signedIn ? (
          <div className="flex items-center gap-2">
            {name && <span className="hidden max-w-36 truncate text-xs text-muted xl:inline">{name}</span>}
            {signOut}
          </div>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(pathname || '/')}`} className="btn-primary btn-sm">
            <LogIn className="h-4 w-4" aria-hidden /> {t.nav.signIn}
          </Link>
        )}
      </nav>

      <button
        type="button"
        className="btn-ghost btn-sm lg:hidden"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => setOpen((v) => !v)}
      >
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        <span className="sr-only">{open ? t.nav.closeMenu : t.nav.openMenu}</span>
      </button>

      {open && (
        <div id="mobile-nav" className="absolute inset-x-0 top-16 border-b border-line bg-parchment px-4 pt-2 pb-4 shadow-lg lg:hidden">
          <nav aria-label={t.nav.mobile} className="flex flex-col">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(pathname, l.href) ? 'page' : undefined}
                className={cn('rounded-xl px-3 py-3 font-semibold text-sandalwood', isActive(pathname, l.href) && 'bg-sand text-vermilion')}
              >
                {l.label}
                {!!l.badge && <span className="ml-2 rounded-full bg-vermilion px-1.5 text-xs font-bold text-white">{l.badge}</span>}
              </Link>
            ))}
            {needsRole && (
              <Link href="/onboarding/role" className="rounded-xl px-3 py-3 font-semibold text-saffron">
                {t.nav.finishSetup}
              </Link>
            )}
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-line pt-3">
              <span className="text-sm font-semibold text-sandalwood-soft">{t.common.language}</span>
              <LanguageSwitcher />
            </div>
            <div className="mt-2 border-t border-line pt-3">
              {signedIn ? (
                <div className="flex items-center justify-between gap-2">
                  {name && <span className="truncate text-sm text-muted">{name}</span>}
                  {signOut}
                </div>
              ) : (
                <Link href={`/login?next=${encodeURIComponent(pathname || '/')}`} className="btn-primary w-full">
                  <LogIn className="h-4 w-4" aria-hidden /> {t.nav.signIn}
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </>
  );
}
