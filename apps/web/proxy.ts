import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, todayIST } from '@yagnika/shared';
import { LOCALE_COOKIE, LOCALE_COOKIE_MAX_AGE } from '@/lib/i18n/config';
import { updateSession } from '@/lib/supabase/session';

/**
 * Next.js 16 "proxy" (the renamed `middleware` convention): refreshes the Supabase session on
 * every page request and enforces role-based access to /user, /priest and /admin.
 *
 * `?lang=te` (or hi / en) — the language URLs search engines index — renders the page in that
 * language and pins it in the locale cookie, as the language switcher does.
 */
export async function proxy(request: NextRequest) {
  // /festivals → this year's list, as a real redirect (a page redirect streams as a meta refresh).
  if (request.nextUrl.pathname === '/festivals') {
    const target = request.nextUrl.clone();
    target.pathname = `/festivals/${todayIST().slice(0, 4)}`;
    return NextResponse.redirect(target);
  }
  const lang = request.nextUrl.searchParams.get('lang');
  const pin = isLocale(lang) && request.cookies.get(LOCALE_COOKIE)?.value !== lang ? lang : null;
  if (pin) request.cookies.set(LOCALE_COOKIE, pin);
  const response = await updateSession(request);
  if (pin) response.cookies.set(LOCALE_COOKIE, pin, { path: '/', maxAge: LOCALE_COOKIE_MAX_AGE, sameSite: 'lax' });
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets, image optimisation, metadata images and files with extensions.
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|mandala.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml|js|json)$).*)',
  ],
};
