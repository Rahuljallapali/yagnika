import { brand, normalizeIndianMobile } from '@yagnika/shared';
import { router } from 'expo-router';
import { ArrowRight, LogIn, Mail, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { GoogleGlyph } from '@/components/GoogleGlyph';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { LegalNote } from '@/components/Legal';
import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Mandala';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, Caption, Mantra } from '@/components/ui/Text';
import { useSettings } from '@/hooks/useCatalog';
import { sendEmailOtp, sendPhoneOtp, signInWithGoogle, signInWithPassword } from '@/lib/auth';
import { authErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type Channel = 'email' | 'phone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignIn() {
  const { t, fmt } = useI18n();
  const settings = useSettings().data;
  const supportEmail = settings?.support_email?.trim() || null;
  // "Mobile number" only once SMS is live (Admin → Settings); until then email / Google only
  const smsOn = settings?.sms_login_enabled === true;
  const [picked, setChannel] = useState<Channel>('email');
  const channel: Channel = smsOn ? picked : 'email';
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  // Password sign-in: only for accounts given a password in Supabase (the Play Store review account)
  const [passwordMode, setPasswordMode] = useState(false);
  const [password, setPassword] = useState('');
  const [sending, setSending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    setError(null);
    if (channel === 'email') {
      const value = email.trim().toLowerCase();
      if (!EMAIL_RE.test(value)) {
        setError(t.auth.errEmail);
        return;
      }
      setSending(true);
      try {
        await sendEmailOtp(value);
        haptic.success();
        router.push({ pathname: '/verify', params: { channel: 'email', target: value } });
      } catch (e) {
        haptic.error();
        setError(authErrorMessage(e, 'email'));
      } finally {
        setSending(false);
      }
      return;
    }
    const national = normalizeIndianMobile(phone);
    if (!national) {
      setError(t.auth.errPhone);
      return;
    }
    setSending(true);
    try {
      await sendPhoneOtp(national);
      haptic.success();
      router.push({ pathname: '/verify', params: { channel: 'phone', target: national } });
    } catch (e) {
      haptic.error();
      setError(authErrorMessage(e, 'phone'));
    } finally {
      setSending(false);
    }
  };

  const passwordSignIn = async () => {
    setError(null);
    const value = email.trim().toLowerCase();
    if (!EMAIL_RE.test(value)) {
      setError(t.auth.errEmail);
      return;
    }
    if (!password) {
      setError(t.authErrors.badPassword);
      return;
    }
    setSending(true);
    try {
      await signInWithPassword(value, password);
      haptic.success();
      router.replace('/');
    } catch (e) {
      haptic.error();
      setError(authErrorMessage(e, 'password'));
    } finally {
      setSending(false);
    }
  };

  const togglePasswordMode = () => {
    setPasswordMode((on) => !on);
    setPassword('');
    setError(null);
  };

  const google = async () => {
    setError(null);
    setGoogleBusy(true);
    try {
      const result = await signInWithGoogle();
      if (result === 'signed-in') {
        haptic.success();
        router.replace('/');
      }
    } catch (e) {
      haptic.error();
      setError(authErrorMessage(e, 'google'));
    } finally {
      setGoogleBusy(false);
    }
  };

  return (
    <Screen watermark={false}>
      <View className="flex-row justify-end pt-2">
        <LanguageSwitcher />
      </View>
      <View className="items-center pt-4">
        <Mandala size={300} opacity={0.14} style={{ position: 'absolute', top: -20 }} />
        <Logo size={64} tagline />
        <Mantra className="mt-6 text-center text-lg">{brand.mantra}</Mantra>
        <Caption className="mt-1 text-center">{t.brand.mantraMeaning}</Caption>
      </View>

      <TempleArchCard style={{ marginTop: 28 }} contentStyle={{ padding: 18 }}>
        <Text className="mb-1 text-center font-heading text-xl text-sandalwood">{t.signin.pranam}</Text>
        <Body className="mb-4 text-center text-sandalwood-soft">{t.signin.intro}</Body>

        {smsOn && !passwordMode ? (
          <Segmented
            value={channel}
            onChange={(c) => {
              setChannel(c);
              setError(null);
            }}
            options={[
              { value: 'email', label: t.auth.email },
              { value: 'phone', label: t.auth.phone },
            ]}
          />
        ) : null}

        <View className="mt-4">
          {passwordMode ? (
            <>
              <Field
                label={t.auth.emailLabel}
                placeholder={t.signin.emailPlaceholder}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
              />
              <Field
                label={t.signin.passwordLabel}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                returnKeyType="go"
                onSubmitEditing={() => void passwordSignIn()}
              />
            </>
          ) : channel === 'email' ? (
            <Field
              label={t.auth.emailLabel}
              placeholder={t.signin.emailPlaceholder}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={() => void sendCode()}
            />
          ) : (
            <Field
              label={t.auth.phoneLabel}
              prefix="+91"
              placeholder="98450 12345"
              value={phone}
              onChangeText={(v) => setPhone(v.replace(/[^\d ]/g, '').slice(0, 12))}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="send"
              onSubmitEditing={() => void sendCode()}
              hint={t.signin.smsHint}
            />
          )}
        </View>

        {error ? (
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        ) : null}

        {passwordMode ? (
          <Button title={t.signin.signInPassword} icon={LogIn} loading={sending} onPress={() => void passwordSignIn()} />
        ) : (
          <Button
            title={channel === 'email' ? t.signin.emailMe : t.signin.textMe}
            icon={channel === 'email' ? Mail : Smartphone}
            loading={sending}
            onPress={() => void sendCode()}
          />
        )}

        <OrnateDivider style={{ marginVertical: 18 }} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t.auth.google}
          disabled={googleBusy}
          onPress={() => void google()}
          className="min-h-[50px] flex-row items-center justify-center gap-3 rounded-full border border-line bg-white active:opacity-80"
          style={{ opacity: googleBusy ? 0.6 : 1 }}>
          <GoogleGlyph />
          <Text className="font-body-bold text-[15px] text-ink">{googleBusy ? t.signin.openingGoogle : t.auth.google}</Text>
          {!googleBusy ? <ArrowRight size={16} color={colors.muted} /> : null}
        </Pressable>

        <Pressable accessibilityRole="button" onPress={togglePasswordMode} className="mt-4 items-center py-1 active:opacity-70">
          <Text className="font-body-semibold text-[13px] text-saffron-dark">{passwordMode ? t.signin.useCode : t.signin.passwordLink}</Text>
        </Pressable>
      </TempleArchCard>

      <LegalNote className="mt-5" />
      <Caption className="mt-3 text-center">
        {t.signin.footer}
        {supportEmail ? ` ${fmt(t.signin.help, { email: supportEmail })}` : ''}
      </Caption>
    </Screen>
  );
}
