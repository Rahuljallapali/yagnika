import { brand, normalizeIndianMobile } from '@yagnika/shared';
import { router } from 'expo-router';
import { ChevronRight, LogOut, MapPinned, Save } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { PriestAvatar } from '@/components/PriestCard';
import { OrnateDivider } from '@/components/brand/Divider';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, H2, Mantra, Overline } from '@/components/ui/Text';
import { updateMyProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';

export default function DevoteeProfile() {
  const { profile, userId, setProfile, signOut, session } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    setName(profile?.full_name ?? '');
    setPhone(profile?.phone ?? '');
  }, [profile?.full_name, profile?.phone]);

  const dirty = name.trim() !== (profile?.full_name ?? '') || phone.trim() !== (profile?.phone ?? '');

  const save = async () => {
    if (!userId) return;
    setMessage(null);
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setMessage({ tone: 'error', text: 'Please enter your full name.' });
      return;
    }
    const normalized = phone.trim() ? normalizeIndianMobile(phone) : null;
    if (phone.trim() && !normalized) {
      setMessage({ tone: 'error', text: 'Please enter a valid 10-digit mobile number.' });
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyProfile(userId, { full_name: trimmedName, phone: normalized });
      setProfile(updated);
      haptic.success();
      setMessage({ tone: 'success', text: 'Profile saved.' });
    } catch (e) {
      haptic.error();
      setMessage({ tone: 'error', text: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const doSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut();
      router.replace('/sign-in');
    } finally {
      setSigningOut(false);
    }
  };

  const contactLine = profile?.email ?? session?.user.email ?? (session?.user.phone ? `+${session.user.phone}` : '');

  return (
    <Screen inTabs header={<AppHeader title="Profile" back={false} logo />}>
      <View className="items-center pb-2 pt-2">
        <PriestAvatar name={profile?.full_name || 'Devotee'} size={84} />
        <H2 className="mt-3 text-center">{profile?.full_name || 'Devotee'}</H2>
        {contactLine ? <Caption className="mt-0.5">{contactLine}</Caption> : null}
      </View>

      <Card className="mt-4">
        <Overline className="mb-3">Your details</Overline>
        <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
        <Field
          label="Mobile number"
          prefix="+91"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          hint="Used to prefill the contact number on your bookings."
        />
        {message ? (
          <Banner tone={message.tone}>
            <BannerText tone={message.tone}>{message.text}</BannerText>
          </Banner>
        ) : null}
        <Button title="Save changes" icon={Save} disabled={!dirty} loading={saving} onPress={() => void save()} />
      </Card>

      <Pressable
        onPress={() => {
          haptic.tap();
          router.push('/addresses');
        }}
        className="mt-4 flex-row items-center rounded-2xl border border-line bg-white p-4 active:opacity-80">
        <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
          <MapPinned size={20} color={colors.saffron} />
        </View>
        <View className="ml-3 flex-1">
          <Text className="font-body-bold text-[15px] text-sandalwood">Saved addresses</Text>
          <Caption>Add, remove or set your default pooja address</Caption>
        </View>
        <ChevronRight size={18} color={colors.muted} />
      </Pressable>

      <Button title="Sign out" icon={LogOut} variant="outline" className="mt-6" loading={signingOut} onPress={() => void doSignOut()} />

      <OrnateDivider style={{ marginTop: 28 }} />
      <Mantra className="text-center">{brand.mantra}</Mantra>
      <Caption className="mt-1 text-center">
        {brand.name} · {brand.tagline} · {brand.supportEmail}
      </Caption>
    </Screen>
  );
}
