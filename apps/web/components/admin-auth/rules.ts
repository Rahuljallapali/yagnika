/**
 * Staff (admin) sign-in helpers shared by /admin/login, first-time setup and Admin → Security.
 * The password rules mirror supabase/config.toml ([auth] minimum_password_length = 12,
 * password_requirements = "lower_upper_letters_digits") — the Auth server enforces them too.
 */
export const PASSWORD_MIN = 12;

export const PASSWORD_RULES: { key: string; label: string; test: (pw: string) => boolean }[] = [
  { key: 'len', label: `At least ${PASSWORD_MIN} characters`, test: (pw) => pw.length >= PASSWORD_MIN },
  { key: 'upper', label: 'An upper-case letter (A–Z)', test: (pw) => /[A-Z]/.test(pw) },
  { key: 'lower', label: 'A lower-case letter (a–z)', test: (pw) => /[a-z]/.test(pw) },
  { key: 'digit', label: 'A number (0–9)', test: (pw) => /[0-9]/.test(pw) },
];

/** 0–4: a rough strength guide shown while typing (the rules above are what's enforced). */
export function passwordStrength(pw: string): { score: number; label: string } {
  if (!pw) return { score: 0, label: '' };
  let score = PASSWORD_RULES.filter((r) => r.test(pw)).length - 1;
  if (pw.length >= 16) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (/^(.)\1+$/.test(pw) || /(password|yagnika|admin|1234|qwerty)/i.test(pw)) score = Math.min(score, 1);
  score = Math.max(0, Math.min(4, score));
  return { score, label: ['Very weak', 'Weak', 'Fair', 'Strong', 'Very strong'][score] };
}

/** Plain-English message for Supabase Auth errors on the staff sign-in screens. */
export function authErrorMessage(err: { code?: string; message?: string; status?: number } | null | undefined): string {
  const code = err?.code ?? '';
  const msg = err?.message ?? '';
  switch (code) {
    case 'invalid_credentials':
      return 'Email or password is incorrect.';
    case 'mfa_verification_failed':
      return 'That code didn’t work. Enter the newest 6-digit code from your authenticator app (and check that the phone’s clock is set automatically).';
    case 'mfa_challenge_expired':
      return 'That code took too long. Enter the newest code from your authenticator app.';
    case 'mfa_factor_name_conflict':
      return 'You already have a device with that name. Choose another name.';
    case 'too_many_enrolled_mfa_factors':
      return 'You have reached the maximum number of authenticator devices. Remove one first.';
    case 'insufficient_aal':
      return 'Please complete the authenticator-app step first.';
    case 'weak_password':
      return `That password is too weak. Use at least ${PASSWORD_MIN} characters with upper- and lower-case letters and a number.`;
    case 'same_password':
      return 'That is already your password. Choose a new one.';
    case 'reauthentication_needed':
      return 'For safety, please sign in again before changing your password.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Too many attempts. Please wait a minute and try again.';
    case 'user_banned':
      return 'This account is blocked.';
    case 'email_not_confirmed':
      return 'This email address has not been confirmed yet.';
  }
  if (/invalid totp/i.test(msg)) return authErrorMessage({ code: 'mfa_verification_failed' });
  if (/fetch|network/i.test(msg)) return 'Could not reach the server. Check your connection and try again.';
  return msg || 'Something went wrong. Please try again.';
}

/** Owner-only recovery when an admin has lost every authenticator device (from the migration header). */
export const RECOVERY_SQL = (email: string) => `delete from auth.mfa_factors where user_id = (select id from auth.users where email = '${email.replace(/'/g, "''")}');`;
