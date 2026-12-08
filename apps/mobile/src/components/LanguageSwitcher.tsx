import { LOCALE_LABELS, LOCALES, type Locale } from '@yagnika/shared';
import { Check, Languages } from 'lucide-react-native';
import { Pressable, View } from 'react-native';

import { Text } from './ui/AppText';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/**
 * English / తెలుగు / हिन्दी. `variant="pills"` is the compact header switch; `variant="list"` the
 * full picker (first run, profile). The choice is stored on the device and, when signed in, on the
 * profile (see LanguageSync).
 */
export function LanguageSwitcher({ variant = 'pills', onChosen }: { variant?: 'pills' | 'list'; onChosen?: (l: Locale) => void }) {
  const { locale, setLocale, t } = useI18n();

  const choose = (l: Locale) => {
    haptic.tap();
    void setLocale(l);
    onChosen?.(l);
  };

  if (variant === 'pills') {
    return (
      <View accessibilityRole="radiogroup" accessibilityLabel={t.common.chooseLanguage} className="flex-row items-center rounded-full border border-line bg-white/80 p-0.5">
        <Languages size={14} color={colors.goldDeep} style={{ marginHorizontal: 5 }} />
        {LOCALES.map((l) => {
          const active = l === locale;
          return (
            <Pressable
              key={l}
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={LOCALE_LABELS[l].english}
              onPress={() => choose(l)}
              hitSlop={4}
              className="rounded-full px-2.5 py-1"
              style={{ backgroundColor: active ? colors.saffron : 'transparent' }}>
              <Text className="font-body-semibold text-xs" style={{ color: active ? colors.white : colors.sandalwoodSoft }}>
                {LOCALE_LABELS[l].short}
              </Text>
            </Pressable>
          );
        })}
      </View>
    );
  }

  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={t.common.chooseLanguage}>
      {LOCALES.map((l) => {
        const active = l === locale;
        return (
          <Pressable
            key={l}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => choose(l)}
            className="mb-3 flex-row items-center rounded-2xl border-2 px-4 py-3.5 active:opacity-90"
            style={[cardShadow, { borderColor: active ? colors.saffron : colors.line, backgroundColor: active ? colors.sand : colors.white }]}>
            <View className="flex-1">
              <Text className="font-body-bold text-lg text-sandalwood">{LOCALE_LABELS[l].native}</Text>
              {l !== 'en' ? <Text className="font-body text-xs text-muted">{LOCALE_LABELS[l].english}</Text> : null}
            </View>
            <View
              className="h-7 w-7 items-center justify-center rounded-full border-2"
              style={{ borderColor: active ? colors.saffron : colors.line, backgroundColor: active ? colors.saffron : colors.white }}>
              {active ? <Check size={15} color={colors.white} strokeWidth={3} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
