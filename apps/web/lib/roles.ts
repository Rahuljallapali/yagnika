import type { Priest, UserRole } from '@yagnika/shared';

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
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return ['ADMIN'];
  return null;
}

export type PriestStage = 'NO_PROFILE' | 'UNPAID' | 'PENDING' | 'REJECTED' | 'ACTIVE';

export function priestStage(priest: Pick<Priest, 'is_verified_paid' | 'verification_status'> | null): PriestStage {
  if (!priest) return 'NO_PROFILE';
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
      return '/priest/payment';
    case 'ACTIVE':
      return '/priest';
  }
}

/** Only allow same-origin relative redirects. */
export function safeNext(next: string | null | undefined, fallback = '/'): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return fallback;
  return next;
}
