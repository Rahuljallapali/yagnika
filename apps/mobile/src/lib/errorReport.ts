import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { isConfigured } from './env';
import { supabase } from './supabase';

const sent = new Set<string>();

/** Sends an unexpected app error to the error log (Admin → Errors on the website). Never throws. */
export function reportAppError(error: unknown, context?: string) {
  try {
    if (!isConfigured) return;
    const e = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error));
    const message = `${context ? `${context}: ` : ''}${e.message || e.name}`.slice(0, 500);
    if (/Network request failed|Failed to fetch|AbortError/i.test(message)) return;
    // Once per app run per error, and at most 20 per run.
    if (sent.has(message) || sent.size >= 20) return;
    sent.add(message);
    void supabase
      .rpc('log_app_error', {
        p_source: 'app',
        p_message: message,
        p_stack: e.stack?.slice(0, 4000) ?? null,
        p_url: null,
        p_release: `${Constants.expoConfig?.version ?? '?'} ${Platform.OS}`,
        p_user_agent: `${Platform.OS} ${String(Platform.Version)}`,
      })
      .then(
        () => undefined,
        () => undefined,
      );
  } catch {
    // reporting must never crash the app
  }
}

type GlobalHandler = (error: unknown, isFatal?: boolean) => void;

/** Reports uncaught JS errors, then lets React Native handle them as before. */
export function installGlobalErrorHandler() {
  const eu = (globalThis as { ErrorUtils?: { getGlobalHandler(): GlobalHandler; setGlobalHandler(h: GlobalHandler): void } }).ErrorUtils;
  if (!eu) return;
  const previous = eu.getGlobalHandler();
  eu.setGlobalHandler((error, isFatal) => {
    reportAppError(error, isFatal ? 'Fatal' : 'Uncaught');
    previous(error, isFatal);
  });
}
