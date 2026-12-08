import { brand } from '@yagnika/shared';
import { router } from 'expo-router';
import { View } from 'react-native';

import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Mandala';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Body, H2, Mantra } from '@/components/ui/Text';
import { useI18n } from '@/providers/I18nProvider';

/** Shown after the account was deleted and the session cleared. */
export default function Goodbye() {
  const { t } = useI18n();
  return (
    <Screen watermark={false} footer={<Button title={t.accountDeletion.goodbyeCta} onPress={() => router.replace('/')} />}>
      <View className="items-center pt-16">
        <Mandala size={300} opacity={0.14} style={{ position: 'absolute', top: 20 }} />
        <Logo size={60} />
        <OrnateDivider />
        <H2 className="text-center">{t.accountDeletion.goodbyeTitle}</H2>
        <Body className="mt-2 text-center text-sandalwood-soft">{t.accountDeletion.goodbyeText}</Body>
        <Mantra className="mt-6 text-center">{brand.mantra}</Mantra>
      </View>
    </Screen>
  );
}
