import { router, useLocalSearchParams } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { OtpInput } from '@/components/ui/OtpInput';
import { AppHeader, Screen } from '@/components/ui/Screen';
import { Banner, BannerText } from '@/components/ui/States';
import { Body, H2 } from '@/components/ui/Text';
import { sendEmailOtp, sendPhoneOtp, verifyEmailOtp, verifyPhoneOtp } from '@/lib/auth';
import { authErrorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';

const CODE_LENGTH = 6;
const RESEND_SECONDS = 30;

export default function Verify() {
  const { channel, target } = useLocalSearchParams<{ channel: 'email' | 'phone'; target: string }>();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(RESEND_SECONDS);
  const [notice, setNotice] = useState<string | null>(null);
  const submitted = useRef('');

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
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
      setNotice('A new code is on its way.');
    } catch (e) {
      setError(authErrorMessage(e, channel === 'phone' ? 'phone' : 'email'));
    }
  };

  const display = channel === 'phone' ? `+91 ${target.slice(0, 5)} ${target.slice(5)}` : target;

  return (
    <Screen header={<AppHeader title="Verify" fallback="/sign-in" />}>
      <View className="items-center pt-6">
        <View className="h-16 w-16 items-center justify-center rounded-full bg-sand">
          <ShieldCheck size={30} color={colors.saffron} />
        </View>
        <H2 className="mt-4 text-center">Enter your code</H2>
        <Body className="mt-1 text-center text-sandalwood-soft">
          We sent a {CODE_LENGTH}-digit code to{'\n'}
          <Text className="font-body-bold text-sandalwood">{display}</Text>
        </Body>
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
        <Button title="Verify & continue" className="mt-5" loading={verifying} disabled={code.length !== CODE_LENGTH} onPress={() => void verify(code)} />
        <Pressable disabled={cooldown > 0} onPress={() => void resend()} className="mt-4 items-center py-2" accessibilityRole="button">
          <Text className={cooldown > 0 ? 'font-body text-sm text-muted' : 'font-body-bold text-sm text-saffron-dark'}>
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </Text>
        </Pressable>
      </Card>
      {channel === 'email' ? (
        <Body className="mt-4 text-center text-[13px] text-muted">Can’t find it? Check your spam or promotions folder.</Body>
      ) : null}
    </Screen>
  );
}
