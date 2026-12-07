import { brand, normalizeIndianMobile } from '@yagnika/shared';
import { router } from 'expo-router';
import { ArrowRight, Mail, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { GoogleGlyph } from '@/components/GoogleGlyph';
import { OrnateDivider } from '@/components/brand/Divider';
import { Logo } from '@/components/brand/Logo';
import { Mandala } from '@/components/brand/Mandala';
import { TempleArchCard } from '@/components/brand/TempleArch';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, Caption, Mantra } from '@/components/ui/Text';
import { sendEmailOtp, sendPhoneOtp, signInWithGoogle } from '@/lib/auth';
import { authErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

type Channel = 'email' | 'phone';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function SignIn() {
  const [channel, setChannel] = useState<Channel>('email');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [sending, setSending] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendCode = async () => {
    setError(null);
    if (channel === 'email') {
      const value = email.trim().toLowerCase();
      if (!EMAIL_RE.test(value)) {
        setError('Please enter a valid email address.');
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
      setError('Please enter a valid 10-digit Indian mobile number.');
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
      <View className="items-center pt-8">
        <Mandala size={300} opacity={0.14} style={{ position: 'absolute', top: -20 }} />
        <Logo size={64} tagline />
        <Mantra className="mt-6 text-center text-lg">{brand.mantra}</Mantra>
        <Caption className="mt-1 text-center">{brand.mantraMeaning}</Caption>
      </View>

      <TempleArchCard style={{ marginTop: 28 }} contentStyle={{ padding: 18 }}>
        <Text className="mb-1 text-center font-heading text-xl text-sandalwood">Pranam 🙏</Text>
        <Body className="mb-4 text-center text-sandalwood-soft">Sign in to book a Pandit or offer your services.</Body>

        <Segmented
          value={channel}
          onChange={(c) => {
            setChannel(c);
            setError(null);
          }}
          options={[
            { value: 'email', label: 'Email' },
            { value: 'phone', label: 'Mobile' },
          ]}
        />

        <View className="mt-4">
          {channel === 'email' ? (
            <Field
              label="Email address"
              placeholder="you@example.com"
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
              label="Mobile number"
              prefix="+91"
              placeholder="98450 12345"
              value={phone}
              onChangeText={(t) => setPhone(t.replace(/[^\d ]/g, '').slice(0, 12))}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              returnKeyType="send"
              onSubmitEditing={() => void sendCode()}
              hint="We’ll text you a 6-digit code."
            />
          )}
        </View>

        {error ? (
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        ) : null}

        <Button
          title={channel === 'email' ? 'Email me a code' : 'Text me a code'}
          icon={channel === 'email' ? Mail : Smartphone}
          loading={sending}
          onPress={() => void sendCode()}
        />

        <OrnateDivider style={{ marginVertical: 18 }} />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Continue with Google"
          disabled={googleBusy}
          onPress={() => void google()}
          className="min-h-[50px] flex-row items-center justify-center gap-3 rounded-full border border-line bg-white active:opacity-80"
          style={{ opacity: googleBusy ? 0.6 : 1 }}>
          <GoogleGlyph />
          <Text className="font-body-bold text-[15px] text-ink">{googleBusy ? 'Opening Google…' : 'Continue with Google'}</Text>
          {!googleBusy ? <ArrowRight size={16} color={colors.muted} /> : null}
        </Pressable>
      </TempleArchCard>

      <Caption className="mt-6 text-center">
        By continuing you agree to treat every ritual with reverence. Need help? {brand.supportEmail}
      </Caption>
    </Screen>
  );
}
