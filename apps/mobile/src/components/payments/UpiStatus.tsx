import { formatINR, type Payment } from '@yagnika/shared';
import { Clock3, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';

import { Text } from '../ui/AppText';
import { useRealtime } from '@/hooks/useRealtime';
import { fetchLatestUpiPayment, type UpiPurpose } from '@/lib/api';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

type Target = { purpose: UpiPurpose; bookingId?: string; orderId?: string; userId?: string };

export interface UpiStatus {
  latest: Payment | null;
  /** submitted and waiting for the Yagnika team */
  pending: boolean;
  /** the latest attempt was refused (review_note says why) */
  rejected: Payment | null;
  reload: () => void;
}

/**
 * The latest manual-UPI payment for a booking / order / the Pandit fee, kept live (Realtime on
 * payments + `refreshKey`, e.g. the booking's payment_status).
 */
export function useUpiStatus(target: Target | null, refreshKey?: unknown): UpiStatus {
  const [latest, setLatest] = useState<Payment | null>(null);
  const purpose = target?.purpose;
  const bookingId = target?.bookingId;
  const orderId = target?.orderId;
  const userId = target?.userId;

  const load = useCallback(() => {
    if (!purpose) return;
    fetchLatestUpiPayment({ purpose, bookingId, orderId, userId })
      .then(setLatest)
      .catch(() => undefined);
  }, [purpose, bookingId, orderId, userId]);

  useEffect(load, [load, refreshKey]);

  const filter = bookingId ? `booking_id=eq.${bookingId}` : orderId ? `samagri_order_id=eq.${orderId}` : userId ? `user_id=eq.${userId}` : undefined;
  useRealtime(`upi:${purpose}:${bookingId ?? orderId ?? userId}`, [{ table: 'payments', event: '*', filter }], load, !!purpose && !!filter);

  return {
    latest,
    pending: latest?.status === 'CREATED' && !!latest.utr,
    rejected: latest?.status === 'FAILED' ? latest : null,
    reload: load,
  };
}

/** "Being verified (UTR …)" / "UPI payment not confirmed: <reason>" for a manual UPI payment. */
export function UpiStatusNote({ status, kind, className = 'mb-3' }: { status: UpiStatus; kind: 'booking' | 'order' | 'fee' | 'tip'; className?: string }) {
  const { t, fmt } = useI18n();
  const U = t.upi;
  const p = status.latest;
  if (!p) return null;
  if (status.pending) {
    const text = { booking: U.verifyingBooking, order: U.verifyingOrder, fee: U.verifyingFee, tip: U.verifyingTip }[kind];
    return (
      <View className={`${className} flex-row gap-2.5 rounded-2xl border border-gold/60 bg-sand px-4 py-3`}>
        <Clock3 size={18} color={colors.goldDeep} style={{ marginTop: 1 }} />
        <View className="flex-1">
          <Text className="font-body-bold text-[13px] text-sandalwood">{U.submittedTitle}</Text>
          <Text className="mt-0.5 font-body text-[13px] leading-5 text-sandalwood">{fmt(text, { amount: formatINR(p.amount_paise / 100), utr: p.utr ?? '' })}</Text>
        </View>
      </View>
    );
  }
  if (status.rejected) {
    return (
      <View className={`${className} flex-row gap-2.5 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3`}>
        <XCircle size={18} color={colors.danger} style={{ marginTop: 1 }} />
        <View className="flex-1">
          <Text className="font-body-bold text-[13px] text-danger">{t.upiApp.rejectedTitle}</Text>
          <Text className="mt-0.5 font-body text-[13px] leading-5 text-danger">{fmt(U.rejected, { reason: status.rejected.review_note ?? '—' })}</Text>
        </View>
      </View>
    );
  }
  return null;
}
