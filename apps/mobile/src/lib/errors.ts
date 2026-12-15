import { FunctionsHttpError } from '@supabase/supabase-js';
import { friendlyErrorI18n } from '@yagnika/shared';

import { dictionaries } from '@/i18n';
import { getRuntimeLocale } from '@/i18n/runtime';

const NETWORK = /Network request failed|Failed to fetch|fetch failed|TypeError: Network|network error/i;
const DEV_NETWORK_HINT = ' (On a phone, EXPO_PUBLIC_SUPABASE_URL must use your PC’s LAN IP, not 127.0.0.1.)';

const rawMessage = (err: unknown): string =>
  typeof err === 'string'
    ? err
    : err && typeof err === 'object' && 'message' in err
      ? String((err as { message: unknown }).message)
      : '';

/**
 * Turns any thrown value (PostgREST, auth, functions, network) into readable copy in the active
 * language. RPC `raise exception` codes are mapped by the shared friendlyErrorI18n table.
 */
export function errorMessage(err: unknown): string {
  const locale = getRuntimeLocale();
  const t = dictionaries[locale];
  const raw = rawMessage(err);
  if (NETWORK.test(raw)) return t.app.networkError + (__DEV__ ? DEV_NETWORK_HINT : '');
  if (!raw) return t.common.somethingWrong;
  // edge functions report METHOD_NOT_ALLOWED for malformed calls — same meaning as INVALID_REQUEST
  return friendlyErrorI18n(raw.replace('METHOD_NOT_ALLOWED', 'INVALID_REQUEST'), locale);
}

/**
 * Edge-function errors carry `{ error: CODE }` in the response body; supabase-js only exposes
 * a generic message, so read the body to get the real code.
 */
export async function functionErrorMessage(err: unknown): Promise<string> {
  if (err instanceof FunctionsHttpError) {
    try {
      const body = (await (err.context as Response).clone().json()) as { error?: string; detail?: string };
      if (body?.error) return errorMessage(body.error);
    } catch {
      // body was not JSON — fall through to the generic message
    }
  }
  return errorMessage(err);
}

/** Supabase Auth errors (sign-in screens), localised. */
export function authErrorMessage(err: unknown, channel: 'email' | 'phone' | 'google' | 'password'): string {
  const t = dictionaries[getRuntimeLocale()];
  const raw = rawMessage(err) || String(err ?? '');
  if (channel === 'password' && /invalid login credentials|invalid_credentials|email not confirmed/i.test(raw)) return t.authErrors.badPassword;
  if (channel === 'phone' && /sms|provider|phone.*(disabled|not enabled|unsupported)|twilio|messagebird|vonage|textlocal/i.test(raw)) {
    return t.auth.errSms;
  }
  if (/rate limit|security purposes|only request this after/i.test(raw)) return t.authErrors.rateLimit;
  if (/token has expired|invalid.*otp|otp.*(invalid|expired)|Token has expired or is invalid|otp_expired/i.test(raw)) {
    return t.auth.errCodeInvalid;
  }
  if (channel === 'google' && /provider is not enabled|Unsupported provider/i.test(raw)) return t.authErrors.googleDisabled;
  if (raw === 'GOOGLE_NO_CODE') return t.authErrors.googleNoCode;
  if (raw === 'GOOGLE_UNAVAILABLE') return t.authErrors.googleUnavailable;
  return errorMessage(err);
}
