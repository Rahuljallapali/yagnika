import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { OtpInput } from '@/components/ui/OtpInput';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, H2 } from '@/components/ui/Text';
import { sendEmailOtp, sendPhoneOtp, verifyEmailOtp, verifyPhoneOtp } from '@/lib/auth';
import { authErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function Verify() {
  const { t, fmt } = useI18n();
  const { channel, target } = useLocalSearchParams<{ channel: 'email' | 'phone'; target: string }>();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [notice, setNotice] = useState<string | null>(null);
  const submitted = useRef('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const verify = async (value: string) => {
    if (value.length !== CODE_LENGTH || verifying) return;
    submitted.current = value;
    setVerifying(true);
    setError(null);
    try {
      if (channel === 'phone') await verifyPhoneOtp(target, value);
      else await verifyEmailOtp(target, value);
      haptic.success();
      router.replace('/');
    } catch (e) {
      haptic.error();
      setError(authErrorMessage(e, channel === 'phone' ? 'phone' : 'email'));
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  useEffect(() => {
    if (code.length === CODE_LENGTH && submitted.current !== code) void verify(code);
    // verify is stable for a given code; re-run only when the code changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  const resend = async () => {
    setError(null);
    setNotice(null);
    try {
      if (channel === 'phone') await sendPhoneOtp(target);
      else await sendEmailOtp(target);
      setCooldown(RESEND_SECONDS);
      submitted.current = '';
      setNotice(t.verify.newCode);
    } catch (e) {
      setError(authErrorMessage(e, channel === 'phone' ? 'phone' : 'email'));
    }
  };

  const display = channel === 'phone' ? `+91 ${target.slice(0, 5)} ${target.slice(5)}` : target;

  return (
    <Screen header={<AppHeader title={t.verify.title} fallback="/sign-in" />}>
      <View className="items-center pt-6">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-sand">
          <ShieldCheck size={30} color={colors.saffron} />
        </View>
        <H2 className="mt-4 text-center">{t.verify.heading}</H2>
        <Body className="mt-1 text-center text-sandalwood-soft">{fmt(t.verify.sentTo, { n: CODE_LENGTH })}</Body>
        <Text className="text-center font-body-bold text-[15px] text-sandalwood">{display}</Text>
      </View>

      <Card className="mt-6">
        <OtpInput length={CODE_LENGTH} value={code} onChange={setCode} autoFocus error={!!error} />
        {error ? (
          <View className="mt-4">
            <Banner tone="error">
              <BannerText tone="error">{error}</BannerText>
            </Banner>
          </View>
        ) : null}
        {notice && !error ? (
          <View className="mt-4">
            <Banner tone="success">
              <BannerText tone="success">{notice}</BannerText>
            </Banner>
          </View>
        ) : null}
        <Button title={t.auth.verify} className="mt-5" loading={verifying} disabled={code.length !== CODE_LENGTH} onPress={() => void verify(code)} />
        <Pressable disabled={cooldown > 0} onPress={() => void resend()} className="mt-4 items-center py-2" accessibilityRole="button">
          <Text className={cooldown > 0 ? 'font-body text-sm text-muted' : 'font-body-bold text-sm text-saffron-dark'}>
            {cooldown > 0 ? fmt(t.verify.resendIn, { s: cooldown }) : t.auth.resend}
          </Text>
        </Pressable>
      </Card>
      {channel === 'email' ? <Body className="mt-4 text-center text-[13px] text-muted">{t.verify.spam}</Body> : null}
    </Screen>
  );
}
