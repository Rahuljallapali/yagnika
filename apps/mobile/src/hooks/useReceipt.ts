import { useState } from 'react';
import { Alert } from 'react-native';

import { fetchBookingReceiptData, fetchOrderReceiptData } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { bookingReceiptHtml, orderReceiptHtml, shareReceiptPdf } from '@/lib/receipt';
import { useI18n } from '@/providers/I18nProvider';

/** Builds a booking / order receipt (current language) and opens the share / save-PDF sheet. */
export function useReceipt() {
  const { t, locale } = useI18n();
  const [busyId, setBusyId] = useState<string | null>(null);

  const run = async (id: string, build: () => Promise<{ html: string; title: string }>) => {
    if (busyId) return;
    setBusyId(id);
    try {
      const { html, title } = await build();
      await shareReceiptPdf(html, title);
      haptic.success();
    } catch (e) {
      haptic.error();
      Alert.alert(t.receipt.share, errorMessage(e));
    } finally {
      setBusyId(null);
    }
  };

  return {
    busyId,
    booking: (id: string) =>
      run(id, async () => {
        const d = await fetchBookingReceiptData(id);
        return { html: bookingReceiptHtml(d, locale), title: `${t.receipt.bookingTitle} · ${d.booking.booking_code}` };
      }),
    order: (id: string) =>
      run(id, async () => {
        const d = await fetchOrderReceiptData(id);
        return { html: orderReceiptHtml(d, locale), title: `${t.receipt.orderTitle} · ${d.order.order_code}` };
      }),
  };
}
