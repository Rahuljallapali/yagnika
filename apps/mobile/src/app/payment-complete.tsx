import { router } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';

import { LoadingView } from '@/components/ui/States';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/**
 * Return target of the Razorpay Payment Link (via the payment-return edge function). The open
 * payment screen is already waiting for the webhook, so this route just steps back to it.
 */
export default function PaymentComplete() {
  const { t } = useI18n();
  useEffect(() => {
    const timer = setTimeout(() => {
      if (router.canGoBack()) router.back();
      else router.replace('/');
    }, 50);
    return () => clearTimeout(timer);
  }, []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.parchment }}>
      <LoadingView label={t.app.returning} />
    </View>
  );
}
