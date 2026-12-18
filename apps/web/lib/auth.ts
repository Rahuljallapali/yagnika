import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import type { AdminSecurity, Priest, Profile, UserRole } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/server';
import { ADMIN_LOGIN, adminSecurityRedirect, homeForRole, priestStage, priestStagePath } from '@/lib/roles';

/** Current user + profile for this request (deduplicated across layouts and pages). */
export const getSession = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user: User | null = data.user ?? null;
  let profile: Profile | null = null;
  if (user) {
    const { data: row } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    profile = (row as Profile | null) ?? null;
  }
  return { supabase, user, profile };
});

/**
 * Server-side role guard (defence in depth — the proxy enforces the same rules).
 * Redirects to /login, /onboarding/role or the caller's own home when the role doesn't match.
 */
export async function requireRole(roles: UserRole[], nextPath: string) {
  const session = await getSession();
  const adminOnly = roles.length === 1 && roles[0] === 'ADMIN';
  if (!session.user) redirect(`${adminOnly ? ADMIN_LOGIN : '/login'}?next=${encodeURIComponent(nextPath)}`);
  const role = session.profile?.role ?? null;
  if (!role) redirect(`/onboarding/role?next=${encodeURIComponent(nextPath)}`);
  if (!roles.includes(role)) redirect(homeForRole(role));
  if (adminOnly) {
    // Admin console: the authenticator step must be done before anything renders (the DB also
    // refuses admin reads at aal1 — this sends the admin to the right step instead of empty pages).
    const gate = adminSecurityRedirect(await getAdminSecurity(), nextPath);
    if (gate) redirect(gate);
  }
  return { supabase: session.supabase, user: session.user, profile: session.profile as Profile & { role: UserRole } };
}

/** Admin pages only a FULL admin may use (settings, money, prices); support staff go back to the dashboard. */
export async function requireFullAdmin(nextPath: string) {
  const r = await requireRole(['ADMIN'], nextPath);
  if (r.profile.admin_access !== 'FULL') redirect('/admin?denied=1');
  return r;
}

/** The signed-in account's admin sign-in state (role, aal, whether the authenticator step is required). */
export const getAdminSecurity = cache(async (): Promise<AdminSecurity | null> => {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data, error } = await supabase.rpc('my_admin_security');
  if (error || !data) return null;
  return data as AdminSecurity;
});

export const getMyPriest = cache(async (): Promise<Priest | null> => {
  const { supabase, user } = await getSession();
  if (!user) return null;
  const { data } = await supabase.from('priests').select('*').eq('id', user.id).maybeSingle();
  return (data as Priest | null) ?? null;
});

/** Requires a fully active (paid + approved) Pandit; otherwise sends them to the right gate. */
export async function requireActivePriest(nextPath: string) {
  const session = await requireRole(['PRIEST'], nextPath);
  const priest = await getMyPriest();
  const stage = priestStage(priest);
  if (stage !== 'ACTIVE' || !priest) redirect(priestStagePath(stage));
  return { ...session, priest };
}
