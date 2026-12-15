import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';

import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

export const authRedirectUrl = () => Linking.createURL('auth/callback');

/** A PKCE code can only be exchanged once; the deep-link route and the browser result may both see it. */
const exchanges = new Map<string, Promise<void>>();

export function exchangeCodeOnce(code: string): Promise<void> {
  let p = exchanges.get(code);
  if (!p) {
    p = (async () => {
      const { data: current } = await supabase.auth.getSession();
      if (current.session) return;
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) throw error;
    })();
    exchanges.set(code, p);
  }
  return p;
}

function paramsFromUrl(url: string): Record<string, string> {
  const out: Record<string, string> = {};
  const parsed = new URL(url);
  parsed.searchParams.forEach((v, k) => {
    out[k] = v;
  });
  // Some providers return errors in the fragment
  if (parsed.hash.length > 1) {
    new URLSearchParams(parsed.hash.slice(1)).forEach((v, k) => {
      out[k] = v;
    });
  }
  return out;
}

/** Google OAuth via the system auth session (works in Expo Go; no native Google module). */
export async function signInWithGoogle(): Promise<'signed-in' | 'cancelled'> {
  const redirectTo = authRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('GOOGLE_UNAVAILABLE');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return 'cancelled';

  const params = paramsFromUrl(result.url);
  if (params.error || params.error_description) {
    throw new Error(params.error_description ?? params.error);
  }
  if (!params.code) throw new Error('GOOGLE_NO_CODE');
  await exchangeCodeOnce(params.code);
  return 'signed-in';
}

export async function sendEmailOtp(email: string) {
  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}

export async function verifyEmailOtp(email: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}

/**
 * Email + password. Only accounts given a password in the Supabase dashboard can use this (e.g. the
 * Play Store review account); normal accounts sign in with a code or Google and have no password.
 */
export async function signInWithPassword(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

/** `phone` is the 10-digit national number; Supabase expects E.164. */
export async function sendPhoneOtp(phone10: string) {
  const { error } = await supabase.auth.signInWithOtp({ phone: `+91${phone10}` });
  if (error) throw error;
}

export async function verifyPhoneOtp(phone10: string, token: string) {
  const { error } = await supabase.auth.verifyOtp({ phone: `+91${phone10}`, token, type: 'sms' });
  if (error) throw error;
}
