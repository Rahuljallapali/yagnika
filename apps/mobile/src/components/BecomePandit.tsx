import { router } from 'expo-router';
import { BookOpenText } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { becomePriest } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Devotee Profile → "Become a Pandit": switches this account to Pandit (one-way, become_priest RPC),
 * then the entry gate opens the Pandit area, which starts with onboarding + KYC.
 */
export function BecomePanditCard() {
  const { t } = useI18n();
  const R = t.role;
  const { profile, setProfile } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (profile?.role !== 'USER') return null;

  const switchNow = async () => {
    setBusy(true);
    setError(null);
    try {
      const updated = await becomePriest();
      haptic.success();
      setProfile(updated);
      router.replace('/');
    } catch (e) {
      haptic.error();
      setError(errorMessage(e));
      setBusy(false);
    }
  };

  const confirm = () => {
    haptic.tap();
    Alert.alert(R.becomeConfirmTitle, R.becomeConfirmText, [
      { text: t.common.cancel, style: 'cancel' },
      { text: R.becomeConfirm, style: 'destructive', onPress: () => void switchNow() },
    ]);
  };

  return (
    <View className="mt-6 rounded-2xl border border-saffron/40 bg-sand p-4">
      <View className="flex-row items-center">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-white">
          <BookOpenText size={20} color={colors.saffron} />
        </View>
        <View className="ml-3 flex-1">
          <Overline>{R.becomeEyebrow}</Overline>
          <Text className="font-heading text-lg text-sandalwood">{R.becomeTitle}</Text>
        </View>
      </View>
      <Caption className="mb-3 mt-2 text-[13px] leading-[19px] text-sandalwood-soft">{R.becomeText}</Caption>
      {error ? (
        <Banner tone="error">
          <BannerText tone="error">{error}</BannerText>
        </Banner>
      ) : null}
      <Button title={busy ? R.becoming : R.becomeCta} icon={BookOpenText} size="sm" loading={busy} onPress={confirm} />
    </View>
  );
}
