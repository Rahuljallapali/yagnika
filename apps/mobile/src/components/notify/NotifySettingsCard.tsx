import { BellOff, BellRing, Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { updateMyNotificationPrefs } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { enablePush, pushPermission, type PushPermission } from '@/lib/push';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

type Pref = 'reminder_emails' | 'festival_push';

/** Reminder emails are not switched on yet (no Brevo key); the switch returns with them. */
const EMAIL_REMINDERS = false;

/** Profile card: this phone's notifications, reminder emails and festival notifications. */
export function NotifySettingsCard() {
  const { t } = useI18n();
  const U = t.notifyUi;
  const { userId, profile, setProfile } = useAuth();
  const [permission, setPermission] = useState<PushPermission | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    pushPermission()
      .then((p) => setPermission(p.status))
      .catch(() => setPermission('undetermined'));
  }, []);

  async function setPref(key: Pref, value: boolean) {
    if (!userId) return;
    setBusy(key);
    setError(null);
    try {
      setProfile(await updateMyNotificationPrefs(userId, { [key]: value }));
      haptic.tap();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const row = (key: Pref, label: string, hint: string) => (
    <View className="mt-3 flex-row items-center gap-3">
      <View className="flex-1">
        <Text className="font-body-semibold text-[14px] text-sandalwood">{label}</Text>
        <Caption>{hint}</Caption>
      </View>
      <Switch
        accessibilityLabel={label}
        value={profile?.[key] ?? true}
        disabled={busy === key}
        onValueChange={(v) => void setPref(key, v)}
        trackColor={{ true: colors.saffron, false: colors.line }}
        thumbColor={colors.white}
      />
    </View>
  );

  const on = permission === 'granted';
  return (
    <Card className="mt-4">
      <Overline className="mb-2">{U.title}</Overline>
      {Platform.OS === 'android' && permission ? (
        <View>
          <View className="flex-row items-center gap-2">
            {on ? <BellRing size={18} color={colors.saffron} /> : <BellOff size={18} color={colors.muted} />}
            <Caption className="flex-1">{on ? U.enabled : permission === 'denied' ? U.blockedApp : U.pushText}</Caption>
          </View>
          {permission === 'undetermined' ? (
            <View className="mt-2">
              <Button
                title={U.enable}
                icon={BellRing}
                size="sm"
                loading={busy === 'push'}
                onPress={async () => {
                  setBusy('push');
                  try {
                    setPermission(await enablePush(U.title));
                  } catch (e) {
                    setError(errorMessage(e));
                  } finally {
                    setBusy(null);
                  }
                }}
              />
            </View>
          ) : permission === 'denied' ? (
            <View className="mt-2">
              <Button title={U.openSettings} icon={Settings} variant="outline" size="sm" onPress={() => void Linking.openSettings()} />
            </View>
          ) : null}
        </View>
      ) : null}
      {EMAIL_REMINDERS ? row('reminder_emails', U.emails, U.emailsHint) : null}
      {row('festival_push', U.festivals, U.festivalsHint)}
      {error ? (
        <View className="mt-3">
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        </View>
      ) : null}
    </Card>
  );
}
