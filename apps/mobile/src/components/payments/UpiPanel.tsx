import { formatINR, normalizeUtr, upiPayLink, UTR_PATTERN, type Payment } from '@yagnika/shared';
import * as Clipboard from 'expo-clipboard';
import { Check, Copy, Smartphone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { UpiQr } from './UpiQr';
import { Text } from '../ui/AppText';
import { Button } from '../ui/Button';
import { Field } from '../ui/Field';
import { Banner, BannerText } from '../ui/States';
import { Caption } from '../ui/Text';
import type { PayMeta, PayRequest } from '@/hooks/usePayment';
import { submitUpiPayment, type UpiPurpose, type UpiSettings } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Pay Yagnika's UPI ID: "Pay with UPI app" (upi://pay link with the exact amount and the booking /
 * order code as the note — Android shows the UPI app chooser), a QR of the same link for paying from
 * another phone, then the UTR → submit_upi_payment (the amount is computed server-side).
 */
export function UpiPanel({ upi, request, meta, onSubmitted }: { upi: UpiSettings; request: PayRequest; meta: PayMeta; onSubmitted: (p: Payment) => void }) {
  const { t, fmt } = useI18n();
  const U = t.upi;
  const A = t.upiApp;
  const [utr, setUtr] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [appError, setAppError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const link = upiPayLink({ upiId: upi.upiId, payeeName: upi.payeeName, amount: meta.amount, note: meta.note });
  const amount = formatINR(meta.amount);

  const openApp = async () => {
    setAppError(null);
    haptic.tap();
    try {
      await Linking.openURL(link);
    } catch {
      setAppError(A.noApp);
    }
  };

  const copy = async () => {
    await Clipboard.setStringAsync(upi.upiId);
    haptic.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const submit = async () => {
    const value = normalizeUtr(utr);
    if (!UTR_PATTERN.test(value)) {
      setError(U.errUtr);
      haptic.warning();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const p = await submitUpiPayment({
        purpose: request.purpose as UpiPurpose,
        utr: value,
        bookingId: 'bookingId' in request ? request.bookingId : null,
        orderId: 'orderId' in request ? request.orderId : null,
        amount: request.purpose === 'DAKSHINA_TIP' ? request.amount : null,
      });
      onSubmitted(p);
    } catch (e) {
      haptic.error();
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <View className="items-center">
        <Text className="font-body-semibold text-xs text-muted">{U.amount}</Text>
        <Text className="font-heading text-[30px] text-saffron-dark">{amount}</Text>
        <Text className="font-body text-[13px] text-sandalwood">
          {U.payTo} <Text className="font-body-bold text-[13px] text-sandalwood">{upi.payeeName}</Text>
        </Text>
        <Pressable onPress={() => void copy()} accessibilityRole="button" accessibilityLabel={U.copy} className="mt-1 flex-row items-center gap-1.5 rounded-full bg-sand px-3 py-1.5">
          <Text className="font-body-bold text-[13px] text-sandalwood">{upi.upiId}</Text>
          {copied ? <Check size={14} color={colors.success} /> : <Copy size={14} color={colors.saffronDark} />}
          <Text className="font-body-semibold text-xs text-saffron-dark">{copied ? U.copied : U.copy}</Text>
        </Pressable>
        <Caption className="mt-1">
          {U.note}: {meta.note}
        </Caption>
      </View>

      <Button title={A.payWithApp} icon={Smartphone} className="mt-4" onPress={() => void openApp()} />
      {appError ? (
        <View className="mt-2">
          <Banner tone="warn">
            <BannerText tone="warn">{appError}</BannerText>
          </Banner>
        </View>
      ) : null}

      <View className="mt-4 items-center">
        <Caption className="mb-2 text-center">{A.qrOtherPhone}</Caption>
        <UpiQr value={link} label={fmt(U.qrLabel, { amount })} />
      </View>

      <View className="mt-4 gap-1.5">
        {A.steps.map((s, i) => (
          <Text key={s} className="font-body text-[13px] leading-5 text-sandalwood">
            {i + 1}. {fmt(s, { amount, name: upi.payeeName })}
          </Text>
        ))}
      </View>

      <Field
        containerClassName="mt-4"
        label={U.utr}
        value={utr}
        onChangeText={(v) => setUtr(v.replace(/[^A-Za-z0-9 ]/g, '').slice(0, 40))}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder={U.utrPlaceholder}
        error={error}
        hint={U.utrHelp}
        style={{ letterSpacing: 1 }}
      />
      <Button title={busy ? U.submitting : U.submit} loading={busy} disabled={!utr.trim()} onPress={() => void submit()} />
    </View>
  );
}
