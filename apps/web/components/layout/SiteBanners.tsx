import { LOCALE_TAGS, type Locale } from '@yagnika/shared';
import { getSession } from '@/lib/auth';
import { getPlatformSettings } from '@/lib/data';
import { getI18n } from '@/lib/i18n/server';
import { AnnouncementBar } from '@/components/layout/AnnouncementBar';
import { BlockedNotice } from '@/components/account/BlockedNotice';

/**
 * Site-wide notices under the header: a blocked-account notice for the signed-in user, and the
 * home-page announcement set in Admin → Settings (current language, English fallback).
 */
export async function SiteBanners() {
  const { locale } = await getI18n();
  let blocked: { reason: string | null } | null = null;
  let announcement: { text: string; lang: Locale } | null = null;
  try {
    const [{ profile }, settings] = await Promise.all([getSession(), getPlatformSettings()]);
    if (profile?.is_blocked) blocked = { reason: profile.blocked_reason };
    if (settings.announcement_active) {
      const own = settings.announcement?.[locale]?.trim();
      const en = settings.announcement?.en?.trim();
      if (own) announcement = { text: own, lang: locale };
      else if (en) announcement = { text: en, lang: 'en' };
    }
  } catch {
    // Supabase unreachable or not configured — no banners.
  }
  if (!blocked && !announcement) return null;
  return (
    <>
      {blocked && <BlockedNotice reason={blocked.reason} compact />}
      {announcement && <AnnouncementBar text={announcement.text} lang={LOCALE_TAGS[announcement.lang]} />}
    </>
  );
}
