import { FunctionsHttpError } from '@supabase/supabase-js';
import { friendlyError, TIP_MAX, TIP_MIN, formatINR } from '@yagnika/shared';

/** Codes raised by the edge functions / auth that the shared RPC map does not cover. */
const EXTRA_MESSAGES: Record<string, string> = {
  ALREADY_PAID: 'This has already been paid. It will reflect here in a moment.',
  PAYMENT_INIT_FAILED: 'We could not start the payment. The payment gateway may not be configured on the server yet.',
  INVALID_AMOUNT: `Please enter an amount between ${formatINR(TIP_MIN)} and ${formatINR(TIP_MAX)}.`,
  INVALID_REQUEST: 'That request was not valid. Please try again.',
  METHOD_NOT_ALLOWED: 'That request was not valid. Please try again.',
};

const NETWORK_HINT =
  'Cannot reach the Yagnika server. Check your internet connection. (On a phone, EXPO_PUBLIC_SUPABASE_URL must use your PC’s LAN IP, not 127.0.0.1.)';

/** Turns any thrown value (PostgREST, auth, functions, network) into readable copy. */
export function errorMessage(err: unknown): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err
        ? String((err as { message: unknown }).message)
        : '';
  const extra = Object.keys(EXTRA_MESSAGES).find((k) => raw.includes(k));
  if (extra) return EXTRA_MESSAGES[extra];
  if (/Network request failed|Failed to fetch|fetch failed|TypeError: Network/i.test(raw)) return NETWORK_HINT;
  if (!raw) return 'Something went wrong. Please try again.';
  return friendlyError(raw);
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

/** Supabase Auth errors for phone sign-in when no SMS provider is configured. */
export function authErrorMessage(err: unknown, channel: 'email' | 'phone' | 'google'): string {
  const raw = err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : String(err ?? '');
  if (channel === 'phone' && /sms|provider|phone.*(disabled|not enabled|unsupported)|twilio|messagebird|vonage|textlocal/i.test(raw)) {
    return 'Phone sign-in is not enabled on this Yagnika server yet (no SMS provider is configured). Please continue with Email or Google.';
  }
  if (/rate limit|security purposes|only request this after/i.test(raw)) {
    return 'Please wait a few seconds before requesting another code.';
  }
  if (/token has expired|invalid.*otp|otp.*(invalid|expired)|Token has expired or is invalid/i.test(raw)) {
    return 'That code is incorrect or has expired. Please check it or request a new one.';
  }
  if (channel === 'google' && /provider is not enabled|Unsupported provider/i.test(raw)) {
    return 'Google sign-in is not enabled on this Yagnika server yet. Please continue with Email.';
  }
  return errorMessage(err);
}
