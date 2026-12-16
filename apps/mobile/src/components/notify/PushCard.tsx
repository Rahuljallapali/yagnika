import AsyncStorage from '@react-native-async-storage/async-storage';
import { BellRing } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Caption } from '@/components/ui/Text';
import { haptic } from '@/lib/haptics';
import { enablePush, pushPermission } from '@/lib/push';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const DISMISS_KEY = 'yagnika.push-dismissed';
const DISMISS_DAYS = 30;

/** "Turn on notifications" card: shown until the person chooses (or for 30 days after "Not now"). */
export function PushCard({ priest = false }: { priest?: boolean }) {
  const { t } = useI18n();
  const U = t.notifyUi;
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let cancelled = false;
    Promise.all([pushPermission(), AsyncStorage.getItem(DISMISS_KEY)])
      .then(([p, dismissed]) => {
        if (!cancelled) setShow(p.status === 'undetermined' && Date.now() - Number(dismissed ?? 0) > DISMISS_DAYS * 86_400_000);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!show) return null;

  return (
    <View className="mb-4 rounded-2xl border border-saffron/50 bg-white px-4 py-3.5" style={cardShadow}>
      <View className="flex-row items-start gap-3">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
          <BellRing size={20} color={colors.saffronDark} />
        </View>
        <View className="flex-1">
          <Text className="font-body-bold text-[15px] text-sandalwood">{U.pushTitle}</Text>
          <Caption>{priest ? U.pushTextPriest : U.pushText}</Caption>
        </View>
      </View>
      <View className="mt-3 flex-row gap-2">
        <View className="flex-1">
          <Button
            title={U.enable}
            icon={BellRing}
            size="sm"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                const s = await enablePush(U.title);
                if (s === 'granted') haptic.success();
              } catch {
                // The profile's notification settings explain a refused permission.
              } finally {
                setBusy(false);
                setShow(false);
              }
            }}
          />
        </View>
        <View className="flex-1">
          <Button
            title={U.later}
            variant="ghost"
            size="sm"
            onPress={() => {
              void AsyncStorage.setItem(DISMISS_KEY, String(Date.now()));
              setShow(false);
            }}
          />
        </View>
      </View>
    </View>
  );
}
