import * as Notifications from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect, useRef } from 'react';

import { refreshPush } from '@/lib/push';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Keeps this phone's push token registered for the signed-in account (when permission is already
 * given) and opens the screen a tapped notification points to.
 */
export function PushSync() {
  const { userId, profile } = useAuth();
  const { t } = useI18n();
  const channelName = t.notifyUi.title;
  const last = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    refreshPush(channelName).catch(() => undefined);
  }, [userId, channelName]);

  useEffect(() => {
    if (!last || !userId || !profile?.role) return;
    const id = last.notification.request.identifier;
    if (handled.current === id) return;
    handled.current = id;
    const url = last.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/')) router.push(url as Href);
  }, [last, userId, profile?.role]);

  return null;
}
