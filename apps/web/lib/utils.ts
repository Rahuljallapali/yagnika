import { friendlyErrorI18n, type Locale } from '@yagnika/shared';

export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}

/**
 * supabase.functions.invoke() wraps non-2xx responses in FunctionsHttpError whose `context` is the
 * raw Response. Pull the `{ error: CODE }` body out and map it to friendly copy in `locale`.
 */
export async function functionErrorMessage(error: unknown, locale: Locale): Promise<string> {
  const ctx = (error as { context?: unknown } | null)?.context;
  if (ctx && typeof (ctx as Response).clone === 'function') {
    try {
      const body = (await (ctx as Response).clone().json()) as { error?: string };
      if (body?.error) return friendlyErrorI18n(body.error, locale);
    } catch {
      // body was not JSON — fall through to the generic message
    }
  }
  return friendlyErrorI18n(error, locale);
}

export function initials(name: string | null | undefined): string {
  if (!name) return 'ॐ';
  const parts = name
    .replace(/^(pt\.|pandit|shri|sri)\s+/i, '')
    .split(/\s+/)
    .filter(Boolean);
  // Array.from keeps a code point together (Latin); Indic names show their first letter.
  const first = (p?: string) => (p ? Array.from(p)[0].toUpperCase() : '');
  return first(parts[0]) + first(parts[1]);
}

/** Display form of a 10-digit Indian mobile: "98450 12345". */
export function formatPhone(phone: string | null | undefined): string {
  if (!phone) return '';
  const d = phone.replace(/\D/g, '').slice(-10);
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : phone;
}
