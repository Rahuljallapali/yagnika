import { router } from 'expo-router';
import { BookOpenText, ChevronRight, Flame } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { LogoMark } from '@/components/brand/Logo';
import { OrnateDivider } from '@/components/brand/Divider';
import { Button } from '@/components/ui/Button';
import { Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, Caption, H1 } from '@/components/ui/Text';
import { setMyRole } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { cardShadow, colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

type Choice = 'USER' | 'PRIEST';

const OPTIONS: { value: Choice; title: string; subtitle: string; points: string[]; icon: typeof Flame }[] = [
  {
    value: 'USER',
    title: 'Devotee',
    subtitle: 'Book a Pooja',
    points: ['Verified Vedic Pandits near you', 'Muhurat-aware scheduling', 'Samagri checklist or full kit'],
    icon: Flame,
  },
  {
    value: 'PRIEST',
    title: 'Pandit / Priest',
    subtitle: 'Offer Services',
    points: ['Receive nearby pooja requests', 'Set your radius & specialities', 'Collect Dakshina digitally'],
    icon: BookOpenText,
  },
];

export default function RoleSelection() {
  const { setProfile, signOut, profile } = useAuth();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
          <Button title="Continue" disabled={!choice} loading={saving} onPress={() => void confirm()} />
          <Button title="Sign out" variant="ghost" size="sm" onPress={() => void signOut()} />
        </View>
      }>
      <View className="items-center pt-6">
        <LogoMark size={72} />
        <H1 className="mt-4 text-center">How will you use{'\n'}Yagnika?</H1>
        <Body className="mt-2 text-center text-sandalwood-soft">
          {profile?.full_name ? `Namaste, ${profile.full_name.split(' ')[0]}. ` : ''}Choose once — this cannot be changed later.
        </Body>
      </View>
      <OrnateDivider />
      {OPTIONS.map((o) => {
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
