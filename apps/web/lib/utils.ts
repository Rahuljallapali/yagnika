import { friendlyError } from '@yagnika/shared';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/** Extra codes returned by the create-payment edge function (not raised by SQL RPCs). */
const EDGE_ERROR_MESSAGES: Record<string, string> = {
  ALREADY_PAID: 'This has already been paid.',
  INVALID_AMOUNT: 'Please enter an amount within the allowed range.',
  INVALID_REQUEST: 'The payment request was incomplete. Please try again.',
  PAYMENT_INIT_FAILED: 'We could not start the payment. Please try again in a moment.',
  METHOD_NOT_ALLOWED: 'Something went wrong. Please try again.',
};

export function errorMessage(err: unknown): string {
  const raw =
    typeof err === 'string' ? err : err && typeof err === 'object' && 'message' in err ? String((err as { message: unknown }).message) : '';
  const code = Object.keys(EDGE_ERROR_MESSAGES).find((k) => raw.includes(k));
  if (code) return EDGE_ERROR_MESSAGES[code];
  return friendlyError(err);
}

/**
 * supabase.functions.invoke() wraps non-2xx responses in FunctionsHttpError whose `context` is the
 * raw Response. Pull the `{ error: CODE }` body out so it can be mapped to friendly copy.
 */
export async function functionErrorMessage(error: unknown): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx && typeof (ctx as Response).clone === 'function') {
    try {
      const body = (await (ctx as Response).clone().json()) as { error?: string };
      if (body?.error) return errorMessage(body.error);
    } catch {
      // body was not JSON — fall through to the generic message
    }
  }
  return errorMessage(error);
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'ॐ';
  const parts = name
    .replace(/^(pt\.|pandit|shri|sri)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  return (parts[0]?.[0] ?? '').toUpperCase() + (parts[1]?.[0] ?? '').toUpperCase();
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** Display form of a 10-digit Indian mobile: "98450 12345". */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const d = phone.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : phone;
}
