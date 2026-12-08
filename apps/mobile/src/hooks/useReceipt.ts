import { useState } from 'react';
import { Alert } from 'react-native';

import { fetchBookingReceiptData, fetchOrderReceiptData } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { bookingReceiptHtml, orderReceiptHtml, shareReceiptPdf, type ReceiptBusiness } from '@/lib/receipt';
import { getCachedSettings } from './useCatalog';
import { useI18n } from '@/providers/I18nProvider';

/** Legal name, support email, address and GSTIN for the receipt header (omitted when unavailable). */
const businessDetails = (): Promise<ReceiptBusiness> => getCachedSettings().catch(() => null);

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
        const [d, business] = await Promise.all([fetchBookingReceiptData(id), businessDetails()]);
        return { html: bookingReceiptHtml(d, locale, business), title: `${t.receipt.bookingTitle} · ${d.booking.booking_code}` };
      }),
    order: (id: string) =>
      run(id, async () => {
        const [d, business] = await Promise.all([fetchOrderReceiptData(id), businessDetails()]);
        return { html: orderReceiptHtml(d, locale, business), title: `${t.receipt.orderTitle} · ${d.order.order_code}` };
      }),
  };
}
