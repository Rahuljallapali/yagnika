import { brand } from '@yagnika/shared';
import { router } from 'expo-router';
import { View } from 'react-native';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Mandala';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Body, H2, Mantra } from '@/components/ui/Text';
import { useI18n } from '@/providers/I18nProvider';

/** First-run language choice (also safe to open later). */
export default function LanguageScreen() {
  const { t, locale, setLocale } = useI18n();

  const done = async () => {
    // Confirms the pre-selected (device) language when nothing was tapped.
    await setLocale(locale);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen watermark={false} footer={<Button title={t.common.continue} onPress={() => void done()} />}>
      <View className="items-center pt-8">
        <Mandala size={300} opacity={0.14} style={{ position: 'absolute', top: -20 }} />
        <Logo size={60} tagline />
        <Mantra className="mt-5 text-center text-lg">{brand.mantra}</Mantra>
      </View>
      <OrnateDivider />
      <H2 className="text-center">{t.language.title}</H2>
      <Body className="mb-5 mt-1 text-center text-sandalwood-soft">{t.language.subtitle}</Body>
      <LanguageSwitcher variant="list" />
    </Screen>
  );
}
