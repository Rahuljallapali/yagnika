import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';

/** Signed per-user unsubscribe token (keyed with the server secret, so it cannot be forged). */
function sig(userId: string): string | null {
  const key = process.env.SUPABASE_SECRET_KEY;
  return key ? createHmac('sha256', key).update(`unsubscribe:${userId}`).digest('base64url').slice(0, 32) : null;
}

export function unsubscribePath(userId: string): string {
  return `/unsubscribe?u=${userId}&s=${sig(userId) ?? ''}`;
}

export function validUnsubscribe(userId: string | undefined, s: string | undefined): userId is string {
  if (!userId || !s || !/^[0-9a-f-]{36}$/i.test(userId)) return false;
  const want = sig(userId);
  return !!want && want.length === s.length && timingSafeEqual(Buffer.from(want), Buffer.from(s));
}
