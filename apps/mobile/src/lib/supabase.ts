import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { env } from './env';

/**
 * When the env vars are missing the root layout renders a configuration screen and never
 * touches the client, so the local CLI defaults below are only used to construct it safely.
 */
const LOCAL_SUPABASE_URL = 'http://127.0.0.1:54321';

export const supabase = createClient(env.supabaseUrl || LOCAL_SUPABASE_URL, env.supabaseAnonKey || 'unset', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
    lock: processLock,
  },
  realtime: {
    params: { eventsPerSecond: 10 },
  },
});

/**
 * Refresh tokens only while the app is foregrounded (recommended by Supabase for React Native):
 * timers are unreliable in the background and a refresh on resume is enough.
 */
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
