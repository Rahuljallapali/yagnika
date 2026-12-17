import { formatINR, PAYMENT_PURPOSE_LABEL_I18N } from '@yagnika/shared';
import { BadgeCheck, CircleCheck, CircleX, Clock3, CreditCard, QrCode, ShieldCheck, X } from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Diya } from './brand/Diya';
import { Mandala } from './brand/Mandala';
import { UpiPanel } from './payments/UpiPanel';
import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import type { usePayment } from '@/hooks/usePayment';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type Payment = ReturnType<typeof usePayment>;

function MethodCard({ selected, onPress, icon: Icon, title, body }: { selected: boolean; onPress: () => void; icon: typeof CreditCard; title: string; body: string }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      className="mb-3 flex-row items-start rounded-2xl border-2 p-3.5"
      style={{ borderColor: selected ? colors.saffron : colors.line, backgroundColor: selected ? colors.sand : colors.white }}>
      <Icon size={22} color={colors.saffron} style={{ marginTop: 1 }} />
      <View className="ml-3 flex-1">
        <Text className="font-body-bold text-[14px] text-sandalwood">{title}</Text>
        <Text className="mt-0.5 font-body text-xs leading-4 text-sandalwood-soft">{body}</Text>
      </View>
    </Pressable>
  );
}

/**
 * Everything around a payment, driven by usePayment(): the Razorpay / UPI choice (when UPI is on),
 * the UPI screen, "being verified" after a UTR, and the Razorpay states (preparing → browser →
 * "Confirming payment…" → success / failure).
 */
export function PaymentSheet({ payment, onClose, successLabel }: { payment: Payment; onClose: () => void; successLabel?: string }) {
  const { t, fmt, locale } = useI18n();
  const insets = useSafeAreaInsets();
  const { state } = payment;
  const U = t.upi;
  const [method, setMethod] = useState<'RAZORPAY' | 'UPI'>('RAZORPAY');
  useEffect(() => {
    if (state.phase === 'choose') setMethod('RAZORPAY');
  }, [state.phase, state.request]);

  const visible = state.phase !== 'idle';
  const amount = state.amountPaise ? formatINR(state.amountPaise / 100) : null;
  const purpose = state.purpose ? PAYMENT_PURPOSE_LABEL_I18N[locale][state.purpose] : t.payment.title;

  // Full-screen UPI page (QR + UTR need room and the keyboard).
  if (state.phase === 'upi' && state.upi && state.meta && state.request) {
    return (
      <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={payment.upiBack} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: colors.parchment, paddingTop: insets.top }}>
          <View className="flex-row items-center px-3 py-2">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={state.upiOnly ? t.common.cancel : U.back}
              onPress={payment.upiBack}
              hitSlop={10}
              style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.sand }}>
              <X size={20} color={colors.sandalwood} />
            </Pressable>
            <Text numberOfLines={1} className="ml-3 flex-1 font-heading text-lg text-sandalwood">
              {U.upi}
            </Text>
          </View>
          <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, paddingBottom: Math.max(insets.bottom, 16) + 24 }}>
              <Text className="mb-3 text-center font-body-bold text-[11px] uppercase tracking-[2px] text-vermilion">{purpose}</Text>
              <UpiPanel upi={state.upi} request={state.request} meta={state.meta} onSubmitted={payment.upiSubmitted} />
              <Button title={state.upiOnly ? t.common.cancel : U.back} variant="ghost" className="mt-2" onPress={payment.upiBack} />
            </ScrollView>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    );
  }

  let icon = <Diya size={40} igniting />;
  let title = t.payment.preparing;
  let body: string | null = t.payApp.connecting;
  let action: { label: string; variant: 'primary' | 'outline' } | null = null;
  let extra: ReactNode = null;
  let showWebhookNote = true;

  switch (state.phase) {
    case 'choose':
      showWebhookNote = false;
      break;
    case 'upiSubmitted':
      icon = <Clock3 size={50} color={colors.goldDeep} />;
      title = U.submittedTitle;
      body = state.purpose === 'BOOKING_ADVANCE' ? `${U.submittedText} ${U.submittedBooking}` : U.submittedText;
      action = { label: t.common.done, variant: 'primary' };
      showWebhookNote = false;
      extra = state.upiPayment?.utr ? (
        <View className="mt-3 flex-row items-center gap-1 rounded-full bg-sand px-3 py-1">
          <BadgeCheck size={14} color={colors.sandalwood} />
          <Text className="font-body-semibold text-xs text-sandalwood">
            UTR {state.upiPayment.utr}
            {amount ? ` · ${amount}` : ''}
          </Text>
        </View>
      ) : null;
      break;
    case 'checkout':
      icon = <ShieldCheck size={44} color={colors.saffron} />;
      title = t.payApp.checkoutTitle;
      body = t.payApp.checkoutText;
      break;
    case 'confirming':
      icon = <Diya size={46} />;
      title = t.payment.confirming;
      body = state.browserDismissed ? t.payApp.checkingBank : t.payApp.waitingBank;
      action = { label: t.payApp.closeLater, variant: 'outline' };
      break;
    case 'captured':
      icon = <CircleCheck size={52} color={colors.success} />;
      title = t.payment.received;
      body = amount ? fmt(t.payApp.receivedText, { purpose, amount }) : fmt(t.payApp.receivedPlain, { purpose });
      action = { label: successLabel ?? t.common.continue, variant: 'primary' };
      break;
    case 'duplicate':
      icon = <Clock3 size={48} color={colors.goldDeep} />;
      title = t.payment.duplicate;
      body = state.message;
      action = { label: t.common.close, variant: 'outline' };
      break;
    case 'failed':
      icon = <CircleX size={52} color={colors.danger} />;
      title = t.payment.failed;
      body = state.message;
      action = { label: t.common.close, variant: 'outline' };
      break;
    case 'timeout':
      icon = <Clock3 size={48} color={colors.goldDeep} />;
      title = t.payment.stillConfirming;
      body = state.message;
      action = { label: t.common.close, variant: 'outline' };
      break;
    case 'error':
      icon = <CircleX size={52} color={colors.danger} />;
      title = t.payment.couldNotStart;
      body = state.message;
      action = { label: t.common.close, variant: 'outline' };
      break;
    default:
      break;
  }

  const dismissable = state.phase === 'choose' || !!action;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => (dismissable ? onClose() : undefined)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(41,37,36,0.55)', justifyContent: 'center', padding: 24 }}>
        <View
          style={{ backgroundColor: colors.parchment, borderRadius: 28, borderWidth: 2, borderColor: colors.gold, padding: 24, alignItems: 'center', overflow: 'hidden' }}>
          <Mandala size={260} opacity={0.1} style={{ position: 'absolute', top: -90, right: -90 }} />
          <Text className="font-body-bold text-[11px] uppercase tracking-[2px] text-vermilion">{purpose}</Text>
          {amount ? <Text className="mt-1 font-heading text-2xl text-sandalwood">{amount}</Text> : null}
          {state.phase === 'choose' ? (
            <View className="mt-4 self-stretch">
              <Text className="mb-3 font-body-bold text-[15px] text-sandalwood">{U.chooseTitle}</Text>
              <MethodCard selected={method === 'RAZORPAY'} onPress={() => setMethod('RAZORPAY')} icon={CreditCard} title={U.razorpay} body={U.razorpaySub} />
              <MethodCard selected={method === 'UPI'} onPress={() => setMethod('UPI')} icon={QrCode} title={U.upi} body={U.upiSub} />
              <Button title={U.continue} className="mt-1" onPress={() => payment.choose(method)} />
              <Button title={t.common.cancel} variant="ghost" className="mt-1" onPress={onClose} />
            </View>
          ) : (
            <>
              <View className="my-5 h-20 items-center justify-center">{icon}</View>
              <Text className="text-center font-heading text-lg text-sandalwood">{title}</Text>
              {body ? <Text className="mt-2 text-center font-body text-sm leading-5 text-sandalwood-soft">{body}</Text> : null}
              {extra}
              {action ? <Button title={action.label} variant={action.variant} className="mt-6" onPress={onClose} /> : null}
            </>
          )}
          {showWebhookNote ? <Text className="mt-4 text-center font-body text-[11px] text-muted">{t.payApp.webhookNote}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}
