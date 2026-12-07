import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/session';

/**
 * Next.js 16 "proxy" (the renamed `middleware` convention): refreshes the Supabase session on
 * every page request and enforces role-based access to /user, /priest and /admin.
 */
export function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Everything except static assets, image optimisation, metadata images and files with extensions.
    '/((?!_next/static|_next/image|favicon.ico|icon.svg|opengraph-image|mandala.svg|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)',
  ],
};
