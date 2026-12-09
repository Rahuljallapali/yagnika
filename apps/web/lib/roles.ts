import type { AdminSecurity, Priest, UserRole } from '@yagnika/shared';

export const ADMIN_LOGIN = '/admin/login';
export const ADMIN_SETUP = '/admin/security/setup';

/** Admin pages reachable without the console gate (they run the sign-in / first-time setup). */
export function isAdminAuthPath(pathname: string): boolean {
  return pathname === ADMIN_LOGIN || pathname === ADMIN_SETUP;
}

/**
 * Where an ADMIN must go before the console renders, or null when the session is good enough:
 * authenticator step done (aal2), or the step isn't required (local demo). With a verified
 * authenticator → the code step; without one → first-time setup.
 */
export function adminSecurityRedirect(sec: Pick<AdminSecurity, 'is_admin_role' | 'aal' | 'mfa_required' | 'verified_factors'> | null, next: string): string | null {
  if (!sec?.is_admin_role) return null;
  if (sec.aal === 'aal2' || !sec.mfa_required) return null;
  const q = `?next=${encodeURIComponent(next)}`;
  return sec.verified_factors > 0 ? ADMIN_LOGIN + q : ADMIN_SETUP + q;
}

export function homeForRole(role: UserRole | null | undefined): string {
  switch (role) {
    case 'ADMIN':
      return '/admin';
    case 'PRIEST':
      return '/priest';
    case 'USER':
      return '/user';
    default:
      return '/onboarding/role';
  }
}

/** Which role(s) may open a protected path prefix. ADMIN may also use the devotee area. */
export function rolesForPath(pathname: string): UserRole[] | null {
  if (pathname === '/user' || pathname.startsWith('/user/')) return ['USER', 'ADMIN'];
  if (pathname === '/priest' || pathname.startsWith('/priest/')) return ['PRIEST'];
  if (pathname === '/support' || pathname.startsWith('/support/')) return ['USER', 'PRIEST'];
  if (isAdminAuthPath(pathname)) return null; // handled by the admin sign-in pages themselves
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return ['ADMIN'];
  return null;
}

export type PriestStage = 'NO_PROFILE' | 'UNPAID' | 'PENDING' | 'REJECTED' | 'SUSPENDED' | 'ACTIVE';

export function priestStage(priest: Pick<Priest, 'is_verified_paid' | 'verification_status'> | null): PriestStage {
  if (!priest) return 'NO_PROFILE';
  // Suspension (by Admin, or because the account was blocked) applies whether or not the fee was paid.
  if (priest.verification_status === 'SUSPENDED') return 'SUSPENDED';
  if (!priest.is_verified_paid) return 'UNPAID';
  if (priest.verification_status === 'APPROVED') return 'ACTIVE';
  return priest.verification_status === 'REJECTED' ? 'REJECTED' : 'PENDING';
}

export function priestStagePath(stage: PriestStage): string {
  switch (stage) {
    case 'NO_PROFILE':
      return '/priest/onboarding';
    case 'UNPAID':
    case 'PENDING':
    case 'REJECTED':
    case 'SUSPENDED':
      return '/priest/payment';
    case 'ACTIVE':
      return '/priest';
  }
}

/**
 * Priest pages a Pandit may open before / outside full activation. A suspended Pandit keeps read-only
 * access to their earnings and payouts.
 */
export function priestGateAllows(pathname: string, stage: PriestStage): boolean {
  if (stage === 'ACTIVE') return true;
  if (pathname.startsWith('/priest/onboarding') || pathname.startsWith('/priest/payment')) return true;
  return stage === 'SUSPENDED' && (pathname.startsWith('/priest/earnings') || pathname.startsWith('/priest/history'));
}

/** Only allow same-origin relative redirects. */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
