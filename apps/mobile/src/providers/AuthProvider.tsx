import type { Session } from '@supabase/supabase-js';
import type { Profile } from '@yagnika/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { dictionaries } from '@/i18n';
import { getRuntimeLocale } from '@/i18n/runtime';
import { fetchProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { unregisterPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';

interface AuthContextValue {
  /** the stored session has been read from AsyncStorage */
  initialized: boolean;
  session: Session | null;
  userId: string | null;
  profile: Profile | null;
  profileLoading: boolean;
  profileError: string | null;
  refreshProfile: () => Promise<Profile | null>;
  setProfile: (p: Profile) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function AuthProvider({ children }: { children: ReactNode }) {
  const [initialized, setInitialized] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfileState] = useState<Profile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (active) setSession(data.session);
      })
      .finally(() => {
        if (active) setInitialized(true);
      });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const loadProfile = useCallback(async (uid: string): Promise<Profile | null> => {
    // The profile row is created by an auth trigger; retry briefly in case we raced it.
    for (let attempt = 0; attempt < 3; attempt++) {
      const p = await fetchProfile(uid);
      if (p) return p;
      await wait(700);
    }
    return null;
  }, []);

  useEffect(() => {
    if (!userId) {
      setProfileState(null);
      setProfileError(null);
      setProfileLoading(false);
      return;
    }
    let active = true;
    setProfileLoading(true);
    setProfileError(null);
    loadProfile(userId)
      .then((p) => {
        if (!active) return;
        setProfileState(p);
        if (!p) setProfileError(dictionaries[getRuntimeLocale()].app.profileMissing);
      })
      .catch((e) => {
        if (active) setProfileError(errorMessage(e));
      })
      .finally(() => {
        if (active) setProfileLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, loadProfile]);

  const refreshProfile = useCallback(async () => {
    if (!userId) return null;
    try {
      const p = await loadProfile(userId);
      setProfileState(p);
      setProfileError(null);
      return p;
    } catch (e) {
      setProfileError(errorMessage(e));
      return null;
    }
  }, [userId, loadProfile]);

  const signOut = useCallback(async () => {
    // This phone stops getting the account's notifications.
    await unregisterPush().catch(() => undefined);
    await supabase.auth.signOut();
    setProfileState(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      initialized,
      session,
      userId,
      profile,
      profileLoading: profileLoading || (!!userId && !profile && !profileError),
      profileError,
      refreshProfile,
      setProfile: setProfileState,
      signOut,
    }),
    [initialized, session, userId, profile, profileLoading, profileError, refreshProfile, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/**
 * For screens that only render behind the auth guard. During the single frame between
 * sign-out and the guard redirect `userId` is '' (queries then match nothing).
 */
export function useSignedInUser() {
  const { userId, profile } = useAuth();
  return { userId: userId ?? '', profile };
}
