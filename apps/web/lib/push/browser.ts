'use client';

import type { SupabaseClient } from '@supabase/supabase-js';

/** Public Firebase web config (these values are meant to ship in the browser). */
const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBWT4RS3Am-X6Bd1UqayJb843XY9_UCswo',
  authDomain: 'yagnika-4f383.firebaseapp.com',
  projectId: 'yagnika-4f383',
  storageBucket: 'yagnika-4f383.firebasestorage.app',
  messagingSenderId: '165489125430',
  appId: '1:165489125430:web:42a97cb95b90f9f5215097',
};
/** Public VAPID key (Firebase → Cloud Messaging → Web Push certificates). */
const VAPID_KEY = 'BCI0uQ5mnsXoVax_YzHPeGbcmaTJG8h4mB4FZxdNt5yJDxuCVGFK-zXzjJ57uEzmHWWcFrmJ-Bi8Ora9E-k3kDc';
const TOKEN_KEY = 'yagnika-push-token';

export type PushSupport = 'ok' | 'unsupported' | 'ios-install';

/** Whether this browser can receive pushes (iPhone/iPad only from a Home Screen web app). */
export async function browserPushSupport(): Promise<PushSupport> {
  if (typeof window === 'undefined' || !('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
    const ios = typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent);
    return ios ? 'ios-install' : 'unsupported';
  }
  const { isSupported } = await import('firebase/messaging');
  return (await isSupported().catch(() => false)) ? 'ok' : 'unsupported';
}

export const browserPermission = (): NotificationPermission | 'unsupported' => (typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);

async function currentToken(): Promise<string> {
  const [{ getApps, initializeApp }, { getMessaging, getToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
  const app = getApps()[0] ?? initializeApp(FIREBASE_CONFIG);
  const registration = await navigator.serviceWorker.register('/push-sw.js');
  await navigator.serviceWorker.ready;
  return getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: registration });
}

async function save(supabase: SupabaseClient, token: string) {
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: 'web' });
  if (error) throw error;
  localStorage.setItem(TOKEN_KEY, token);
}

/** Asks for permission (call from a click) and registers this browser. */
export async function enableBrowserPush(supabase: SupabaseClient): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission();
  if (permission === 'granted') await save(supabase, await currentToken());
  return permission;
}

/** With permission already given, keeps this browser's token registered to the signed-in user. */
export async function refreshBrowserPush(supabase: SupabaseClient): Promise<void> {
  if (browserPermission() !== 'granted') return;
  await save(supabase, await currentToken());
}

/** Stops pushes to this browser. */
export async function disableBrowserPush(supabase: SupabaseClient): Promise<void> {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) await supabase.rpc('unregister_push_token', { p_token: token });
  localStorage.removeItem(TOKEN_KEY);
  try {
    const [{ getApps, initializeApp }, { getMessaging, deleteToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
    await deleteToken(getMessaging(getApps()[0] ?? initializeApp(FIREBASE_CONFIG)));
  } catch {
    // Nothing registered in this browser.
  }
}

/** The token this browser registered (sent with sign-out so the next person doesn't get its alerts). */
export const storedPushToken = () => (typeof localStorage === 'undefined' ? null : localStorage.getItem(TOKEN_KEY));
export const forgetPushToken = () => localStorage.removeItem(TOKEN_KEY);
