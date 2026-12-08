import { router } from 'expo-router';
import { BookOpenText, ChevronRight, Flame } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { OrnateDivider } from '@/components/brand/Divider';
import { LogoMark } from '@/components/brand/Logo';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, Caption, H1 } from '@/components/ui/Text';
import { setMyRole } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

type Choice = 'USER' | 'PRIEST';

export default function RoleSelection() {
  const { t, fmt } = useI18n();
  const { setProfile, signOut, profile } = useAuth();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options: { value: Choice; title: string; subtitle: string; points: string[]; icon: typeof Flame }[] = [
    { value: 'USER', title: t.role.devoteeTitle, subtitle: t.role.devoteeSub, points: t.role.devoteePoints, icon: Flame },
    { value: 'PRIEST', title: t.role.priestTitle, subtitle: t.role.priestSub, points: t.role.priestPoints, icon: BookOpenText },
  ];

  const confirm = async () => {
    if (!choice) return;
    setSaving(true);
    setError(null);
    try {
      const updated = await setMyRole(choice);
      haptic.success();
      setProfile(updated);
      // The index gate routes by the new role once the protected groups re-evaluate.
      router.replace('/');
    } catch (e) {
      haptic.error();
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <View className="gap-2">
          <Button title={choice === 'PRIEST' ? t.role.asPandit : choice === 'USER' ? t.role.asDevotee : t.role.choose} disabled={!choice} loading={saving} onPress={() => void confirm()} />
          <Button title={t.app.signOut} variant="ghost" size="sm" onPress={() => void signOut()} />
        </View>
      }>
      <View className="flex-row justify-end pt-1">
        <LanguageSwitcher />
      </View>
      <View className="items-center pt-2">
        <LogoMark size={72} />
        <H1 className="mt-4 text-center">{t.role.title}</H1>
        {profile?.full_name ? <Body className="mt-1 text-center text-sandalwood">{fmt(t.dashboard.namasteName, { name: profile.full_name.split(' ')[0] })}</Body> : null}
        <Body className="mt-2 text-center text-sandalwood-soft">{t.role.subtitle}</Body>
      </View>
      <OrnateDivider />
      {options.map((o) => {
        const active = choice === o.value;
        const Icon = o.icon;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active }}
            onPress={() => {
              haptic.tap();
              setChoice(o.value);
            }}
            className="mb-4 rounded-3xl border-2 p-5 active:opacity-90"
            style={[cardShadow, { borderColor: active ? colors.saffron : colors.line, backgroundColor: active ? colors.sand : colors.white }]}>
            <View className="flex-row items-center">
              <View className="h-14 w-14 items-center justify-center rounded-2xl" style={{ backgroundColor: active ? colors.saffron : colors.sand }}>
                <Icon size={28} color={active ? colors.white : colors.saffron} />
              </View>
              <View className="ml-4 flex-1">
                <Text className="font-heading text-lg text-sandalwood">{o.title}</Text>
                <Text className="font-body-bold text-sm text-saffron-dark">{o.subtitle}</Text>
              </View>
              <ChevronRight size={20} color={active ? colors.saffron : colors.muted} />
            </View>
            <View className="mt-3 gap-1">
              {o.points.map((p) => (
                <Caption key={p} className="text-[13px] text-sandalwood-soft">
                  ✦ {p}
                </Caption>
              ))}
            </View>
          </Pressable>
        );
      })}
      {error ? (
        <Banner tone="error">
          <BannerText tone="error">{error}</BannerText>
        </Banner>
      ) : null}
    </Screen>
  );
}
