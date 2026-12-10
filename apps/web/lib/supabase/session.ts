import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { ADMIN_LOGIN, adminSecurityRedirect, homeForRole, priestGateAllows, priestStage, priestStagePath, rolesForPath } from '@/lib/roles';
import type { AdminSecurity, UserRole } from '@yagnika/shared';

/**
 * Refreshes the Supabase session cookie on every request and enforces role-based access to
 * /user, /priest and /admin. Server components repeat the role check (defence in depth).
 */
export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
      },
    },
  });

  // Validates the JWT with the Auth server and rotates the refresh token when needed.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname, search } = request.nextUrl;
  const allowed = rolesForPath(pathname);
  const needsRoleChoice = pathname === '/onboarding/role';
  if (!allowed && !needsRoleChoice) return response;

  const redirectTo = (path: string) => {
    const target = request.nextUrl.clone();
    const [rest, hash] = path.split('#');
    const [p, q] = rest.split('?');
    target.pathname = p;
    target.search = q ? `?${q}` : '';
    target.hash = hash ? `#${hash}` : '';
    const res = NextResponse.redirect(target);
    // carry refreshed auth cookies across the redirect
    for (const c of response.cookies.getAll()) res.cookies.set(c);
    return res;
  };

  const adminArea = pathname === '/admin' || pathname.startsWith('/admin/');
  if (!user) return redirectTo(`${adminArea ? ADMIN_LOGIN : '/login'}?next=${encodeURIComponent(pathname + search)}`);

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  const role = (profile?.role ?? null) as UserRole | null;

  if (needsRoleChoice) return role ? redirectTo(homeForRole(role)) : response;
  if (!role) return redirectTo(`/onboarding/role?next=${encodeURIComponent(pathname + search)}`);
  // "Become a Pandit" links open Pandit onboarding; a signed-in devotee first switches the account on Profile.
  if (role === 'USER' && pathname.startsWith('/priest/onboarding')) return redirectTo('/user/profile#become-pandit');
  if (allowed && !allowed.includes(role)) return redirectTo(homeForRole(role));

  // Admin console: password / email code alone (aal1) isn't enough while the authenticator step is
  // required — send the admin to the code step, or to first-time setup when no authenticator exists.
  if (adminArea && role === 'ADMIN') {
    const { data: sec } = await supabase.rpc('my_admin_security');
    const gate = adminSecurityRedirect(sec as AdminSecurity | null, pathname + search);
    if (gate) return redirectTo(gate);
  }

  // Pandit activation gate: until paid + approved (and while suspended), only onboarding, the
  // payment/review page and — when suspended — earnings are reachable. Done here (before rendering)
  // so it is a real 307 rather than a post-stream refresh.
  const gateFree = pathname.startsWith('/priest/onboarding') || pathname.startsWith('/priest/payment');
  if (role === 'PRIEST' && pathname.startsWith('/priest') && !gateFree) {
    const { data: priest } = await supabase.from('priests').select('is_verified_paid, verification_status').eq('id', user.id).maybeSingle();
    const stage = priestStage(priest);
    if (!priestGateAllows(pathname, stage)) return redirectTo(priestStagePath(stage));
  }
  return response;
}
