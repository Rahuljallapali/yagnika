import { useEffect, useRef } from 'react';

import { updateMyLanguage } from '@/lib/api';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Keeps the UI language and `profiles.preferred_language` in step:
 *  - a language picked on this device is saved to the signed-in profile;
 *  - with no choice on this device yet, the profile's language is adopted once per sign-in.
 */
export function LanguageSync() {
  const { userId, profile, setProfile } = useAuth();
  const { locale, chosen, ready, adoptLocale } = useI18n();
  const adoptedFor = useRef<string | null>(null);
  const saving = useRef<string | null>(null);
  const preferred = profile?.preferred_language ?? null;

  useEffect(() => {
    if (!ready || !userId || !preferred) return;
    if (!chosen) {
      if (adoptedFor.current !== userId) {
        adoptedFor.current = userId;
        if (preferred !== locale) adoptLocale(preferred);
      }
      return;
    }
    if (preferred === locale || saving.current === `${userId}:${locale}`) return;
    saving.current = `${userId}:${locale}`;
    updateMyLanguage(userId, locale)
      .then((p) => setProfile(p))
      .catch(() => {
        // the device keeps its choice; the profile is updated on the next change
      })
      .finally(() => {
        saving.current = null;
      });
  }, [ready, chosen, locale, preferred, userId, adoptLocale, setProfile]);

  return null;
}
