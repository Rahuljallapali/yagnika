import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { supabase } from './supabase';

/**
 * App push notifications through Firebase Cloud Messaging. The native FCM token is stored in
 * push_tokens (register_push_token); the website's notification routes send to it. Messages are
 * data-only, so expo-notifications shows them on the "reminders" channel and a tap opens data.url.
 */
export const PUSH_CHANNEL = 'reminders';

export type PushPermission = 'granted' | 'denied' | 'undetermined';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

async function ensureChannel(name: string) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(PUSH_CHANNEL, {
    name,
    importance: AndroidImportance.HIGH,
    lightColor: '#EA580C',
  });
}

export async function pushPermission(): Promise<{ status: PushPermission; canAskAgain: boolean }> {
  const p = await Notifications.getPermissionsAsync();
  return { status: p.status as PushPermission, canAskAgain: p.canAskAgain };
}

async function register(channelName: string): Promise<void> {
  if (Platform.OS !== 'android') return; // iOS is not published yet
  await ensureChannel(channelName);
  const { data: token } = await Notifications.getDevicePushTokenAsync();
  if (typeof token !== 'string' || !token) return;
  const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: 'android' });
  if (error) throw error;
}

/** Asks for permission (from a button) and registers this phone. */
export async function enablePush(channelName: string): Promise<PushPermission> {
  // The channel must exist before Android 13+ shows the permission prompt.
  await ensureChannel(channelName);
  const p = await Notifications.requestPermissionsAsync();
  if (p.status === 'granted') await register(channelName);
  return p.status as PushPermission;
}

/** With permission already given, keeps this phone registered to the signed-in account. */
export async function refreshPush(channelName: string): Promise<void> {
  if ((await pushPermission()).status === 'granted') await register(channelName);
}

/** Before signing out: this phone stops getting the account's notifications. */
export async function unregisterPush(): Promise<void> {
  if (Platform.OS !== 'android' || (await pushPermission()).status !== 'granted') return;
  const { data: token } = await Notifications.getDevicePushTokenAsync();
  if (typeof token === 'string' && token) await supabase.rpc('unregister_push_token', { p_token: token });
}
