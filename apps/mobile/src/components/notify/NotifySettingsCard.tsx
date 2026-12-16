import {
  DAY_MARKER_NAMES,
  DEVOTIONAL_ALERTS,
  DEVOTIONAL_DAY_NAMES,
  hourLabel,
  JAPA_HOURS,
  notifyPrefsOf,
  PANCHANG_NAMES,
  REMINDER_HOURS,
  type DayMarker,
  type DevotionalAlert,
  type NotifyPrefs,
} from '@yagnika/shared';
import { BellOff, BellRing, Settings } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Linking, Platform, Switch, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dropdown } from '@/components/ui/Dropdown';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { updateMyNotificationPrefs } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { enablePush, pushPermission, type PushPermission } from '@/lib/push';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

type Pref = 'reminder_emails' | 'festival_push' | 'morning_panchangam';

/** Reminder emails are not switched on yet (no Brevo key); the switch returns with them. */
const EMAIL_REMINDERS = false;

/** Profile card: this phone's notifications, reminder time, emails, festivals, vratams / tithis and personal reminders. */
export function NotifySettingsCard() {
  const { t, locale } = useI18n();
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

  async function setPref<K extends keyof NotifyPrefs>(key: K, value: NotifyPrefs[K]) {
    if (!userId) return;
    setBusy(key);
    setError(null);
    try {
      setProfile(await updateMyNotificationPrefs(userId, { [key]: value } as Partial<NotifyPrefs>));
      haptic.tap();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  const prefs = notifyPrefsOf(profile ?? {});
  const alerts = prefs.devotional_alerts;
  const alertLabel = (a: DevotionalAlert) =>
    a === 'MAHALAYA' ? U.mahalaya : a === 'SPECIAL' ? U.special : a === 'SHIVARATRI' ? DEVOTIONAL_DAY_NAMES.SHIVARATRI[locale] : DAY_MARKER_NAMES[a as DayMarker][locale];
  const setAlert = (a: DevotionalAlert, on: boolean) =>
    void setPref('devotional_alerts', DEVOTIONAL_ALERTS.filter((x) => (x === a ? on : alerts.includes(x))));

  const row = (key: Pref, label: string, hint: string) => (
    <View className="mt-3 flex-row items-center gap-3">
      <View className="flex-1">
        <Text className="font-body-semibold text-[14px] text-sandalwood">{label}</Text>
        <Caption>{hint}</Caption>
      </View>
      <Switch
        accessibilityLabel={label}
        value={prefs[key]}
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
      <View className="mt-4">
        <Text className="font-body-semibold text-[14px] text-sandalwood">{U.devotionalTitle}</Text>
        <Caption>{U.devotionalHint}</Caption>
        {DEVOTIONAL_ALERTS.map((a) => (
          <View key={a} className="mt-2 flex-row items-center gap-3">
            <Text className="flex-1 text-[14px] text-sandalwood">{alertLabel(a)}</Text>
            <Switch
              accessibilityLabel={alertLabel(a)}
              value={alerts.includes(a)}
              disabled={busy === 'devotional_alerts'}
              onValueChange={(v) => setAlert(a, v)}
              trackColor={{ true: colors.saffron, false: colors.line }}
              thumbColor={colors.white}
            />
          </View>
        ))}
      </View>
      <View className="mt-5">
        <Text className="mb-2 font-body-semibold text-[14px] text-sandalwood">{U.personalTitle}</Text>
        <Dropdown
          label={U.reminderHour}
          hint={U.reminderHourHint}
          value={String(prefs.reminder_hour)}
          onChange={(v) => void setPref('reminder_hour', Number(v))}
          options={REMINDER_HOURS.map((h) => ({ value: String(h), label: hourLabel(h) }))}
        />
        <Dropdown
          label={U.janma}
          hint={U.janmaHint}
          value={prefs.janma_nakshatra ? String(prefs.janma_nakshatra) : ''}
          onChange={(v) => void setPref('janma_nakshatra', v ? Number(v) : null)}
          options={[{ value: '', label: U.janmaNone }, ...PANCHANG_NAMES[locale].nakshatra.map((n, i) => ({ value: String(i + 1), label: n }))]}
        />
        <Dropdown
          label={U.japa}
          value={prefs.japa_reminder_hour ? String(prefs.japa_reminder_hour) : ''}
          onChange={(v) => void setPref('japa_reminder_hour', v ? Number(v) : null)}
          options={[{ value: '', label: U.japaOff }, ...JAPA_HOURS.map((h) => ({ value: String(h), label: hourLabel(h) }))]}
        />
      </View>
      {row('morning_panchangam', U.morning, U.morningHint)}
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
