import { formatINR, PAYMENT_PURPOSE_LABEL_I18N } from '@yagnika/shared';
import { CircleCheck, CircleX, Clock3, ShieldCheck } from 'lucide-react-native';
import { ActivityIndicator, Modal, View } from 'react-native';

import { Diya } from './brand/Diya';
import { Mandala } from './brand/Mandala';
import { Text } from './ui/AppText';
import { Button } from './ui/Button';
import type { PaymentState } from '@/hooks/usePayment';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Full-screen status for the payment flow: preparing → (browser) → "Confirming payment…" →
 * success / failure. Driven entirely by usePayment().state.
 */
export function PaymentSheet({ state, onClose, successLabel }: { state: PaymentState; onClose: () => void; successLabel?: string }) {
  const { t, fmt, locale } = useI18n();
  const visible = state.phase !== 'idle';
  const amount = state.amountPaise ? formatINR(state.amountPaise / 100) : null;
  const purpose = state.purpose ? PAYMENT_PURPOSE_LABEL_I18N[locale][state.purpose] : t.payment.title;

  let icon = <ActivityIndicator size="large" color={colors.saffron} />;
  let title = t.payment.preparing;
  let body: string | null = t.payApp.connecting;
  let action: { label: string; variant: 'primary' | 'outline' } | null = null;

  switch (state.phase) {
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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={() => (action ? onClose() : undefined)} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: 'rgba(41,37,36,0.55)', justifyContent: 'center', padding: 24 }}>
        <View
          style={{ backgroundColor: colors.parchment, borderRadius: 28, borderWidth: 2, borderColor: colors.gold, padding: 24, alignItems: 'center', overflow: 'hidden' }}>
          <Mandala size={260} opacity={0.1} style={{ position: 'absolute', top: -90, right: -90 }} />
          <Text className="font-body-bold text-[11px] uppercase tracking-[2px] text-vermilion">{purpose}</Text>
          {amount ? <Text className="mt-1 font-heading text-2xl text-sandalwood">{amount}</Text> : null}
          <View className="my-5 h-20 items-center justify-center">{icon}</View>
          <Text className="text-center font-heading text-lg text-sandalwood">{title}</Text>
          {body ? <Text className="mt-2 text-center font-body text-sm leading-5 text-sandalwood-soft">{body}</Text> : null}
          {action ? <Button title={action.label} variant={action.variant} className="mt-6" onPress={onClose} /> : null}
          <Text className="mt-4 text-center font-body text-[11px] text-muted">{t.payApp.webhookNote}</Text>
        </View>
      </View>
    </Modal>
  );
}
