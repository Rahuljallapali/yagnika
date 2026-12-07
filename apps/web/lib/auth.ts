import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import type { Priest, Profile, UserRole } from '@yagnika/shared';
import { createClient } from '@/lib/supabase/server';
import { homeForRole, priestStage, priestStagePath } from '@/lib/roles';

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
  if (!session.user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  const role = session.profile?.role ?? null;
  if (!role) redirect(`/onboarding/role?next=${encodeURIComponent(nextPath)}`);
  if (!roles.includes(role)) redirect(homeForRole(role));
  return { supabase: session.supabase, user: session.user, profile: session.profile as Profile & { role: UserRole } };
}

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
