import { brand, normalizeIndianMobile } from '@yagnika/shared';
import { router, type Href } from 'expo-router';
import { ChevronRight, History, LogOut, MapPinned, Package, Save, Users, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AvatarUpload } from '@/components/AvatarUpload';
import { BecomePanditCard } from '@/components/BecomePandit';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { DeleteAccountCard, LegalLinks } from '@/components/Legal';
import { NotifySettingsCard } from '@/components/notify/NotifySettingsCard';
import { BlockedNotice } from '@/components/Notices';
import { OrnateDivider } from '@/components/brand/Divider';
import { SupportLink } from '@/components/support/Support';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Caption, H2, Mantra, Overline } from '@/components/ui/Text';
import { useSettings } from '@/hooks/useCatalog';
import { updateMyProfile } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAuth } from '@/providers/AuthProvider';
import { useI18n } from '@/providers/I18nProvider';

function LinkRow({ icon: Icon, title, hint, href }: { icon: LucideIcon; title: string; hint: string; href: Href }) {
  return (
    <Pressable
      onPress={() => {
        haptic.tap();
        router.push(href);
      }}
      className="mt-3 flex-row items-center rounded-2xl border border-line bg-white p-4 active:opacity-80">
      <View className="h-10 w-10 items-center justify-center rounded-full bg-sand">
        <Icon size={20} color={colors.saffron} />
      </View>
      <View className="ml-3 flex-1">
        <Text className="font-body-bold text-[15px] text-sandalwood">{title}</Text>
        <Caption>{hint}</Caption>
      </View>
      <ChevronRight size={18} color={colors.muted} />
    </Pressable>
  );
}

export default function DevoteeProfile() {
  const { t } = useI18n();
  const { profile, userId, setProfile, signOut, session } = useAuth();
  const supportEmail = useSettings().data?.support_email?.trim() || null;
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
      setMessage({ tone: 'error', text: t.profile.errName });
      return;
    }
    const normalized = phone.trim() ? normalizeIndianMobile(phone) : null;
    if (phone.trim() && !normalized) {
      setMessage({ tone: 'error', text: t.profile.errPhone });
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyProfile(userId, { full_name: trimmedName, phone: normalized });
      setProfile(updated);
      haptic.success();
      setMessage({ tone: 'success', text: t.profile.saved });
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
  const displayName = profile?.full_name || t.priest.devoteeFallback;

  return (
    <Screen inTabs header={<AppHeader title={t.profile.title} back={false} logo />}>
      <View className="items-center pb-2 pt-2">
        <H2 className="text-center">{displayName}</H2>
        {contactLine ? <Caption className="mt-0.5">{contactLine}</Caption> : null}
      </View>

      {profile?.is_blocked ? (
        <View className="mt-3">
          <BlockedNotice reason={profile.blocked_reason} compact />
        </View>
      ) : null}

      <Card className="mt-4">
        <Overline className="mb-3">{t.profile.photo}</Overline>
        <AvatarUpload name={displayName} hint={t.profile.photoHint} />
      </Card>

      <Card className="mt-4">
        <Overline className="mb-3">{t.profile.personal}</Overline>
        <Field label={t.profile.fullName} value={name} onChangeText={setName} autoCapitalize="words" autoComplete="name" />
        <Field
          label={t.profile.mobile}
          prefix="+91"
          value={phone}
          onChangeText={(v) => setPhone(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          hint={t.profile.mobileHint}
        />
        {message ? (
          <Banner tone={message.tone}>
            <BannerText tone={message.tone}>{message.text}</BannerText>
          </Banner>
        ) : null}
        <Button title={t.profile.saveChanges} icon={Save} disabled={!dirty} loading={saving} onPress={() => void save()} />
      </Card>

      <Card className="mt-4">
        <Overline className="mb-2">{t.language.appLanguage}</Overline>
        <LanguageSwitcher variant="list" />
      </Card>

      <NotifySettingsCard />

      <LinkRow icon={History} title={t.history.title} hint={t.profileApp.historyHint} href="/history" />
      <LinkRow icon={Package} title={t.orders.title} hint={t.profileApp.ordersHint} href="/orders" />
      <LinkRow icon={MapPinned} title={t.address.book.title} hint={t.profileApp.addressesHint} href="/addresses" />
      <LinkRow icon={Users} title={t.family.openLink} hint={t.family.openText} href="/family" />
      <SupportLink />

      <BecomePanditCard />

      <LegalLinks />

      <Button title={t.app.signOut} icon={LogOut} variant="outline" className="mt-6" loading={signingOut} onPress={() => void doSignOut()} />

      <DeleteAccountCard />

      <OrnateDivider style={{ marginTop: 28 }} />
      <Mantra className="text-center">{brand.mantra}</Mantra>
      <Caption className="mt-1 text-center">
        {brand.name} · {t.brand.tagline}
        {supportEmail ? ` · ${supportEmail}` : ''}
      </Caption>
    </Screen>
  );
}
