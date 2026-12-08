import { formatINR, type Refund } from '@yagnika/shared';
import { CircleCheck, Clock3, RotateCcw, TriangleAlert } from 'lucide-react-native';
import { View } from 'react-native';

import { Text } from './ui/AppText';
import { formatDateL } from '@/i18n/format';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

/** ₹ still to be refunded: `owed` (paid − fee, or the order total) minus refunds not failed. */
export const refundRemaining = (owed: number, refunds: Refund[]) =>
  Math.max(0, owed - refunds.filter((r) => r.status !== 'FAILED').reduce((n, r) => n + r.amount, 0));

/**
 * Refund position of a cancelled booking / order, from the `refunds` table:
 * PENDING "Refund initiated", PROCESSED "Refunded on …", MANUAL "Refunded", plus what is still due.
 */
export function RefundStatus({ refunds, owed, compact = false }: { refunds: Refund[]; owed: number; compact?: boolean }) {
  const { t, fmt, locale } = useI18n();
  const remaining = refundRemaining(owed, refunds);
  if (!refunds.length && remaining <= 0) return null;

  const line = (r: Refund) => {
    const amount = formatINR(r.amount);
    if (r.status === 'PROCESSED') return { icon: CircleCheck, color: colors.success, text: fmt(t.refund.processed, { amount, date: formatDateL(r.processed_at ?? r.created_at, locale) }) };
    if (r.status === 'MANUAL') return { icon: CircleCheck, color: colors.success, text: fmt(t.refund.manual, { amount }) };
    if (r.status === 'PENDING') return { icon: Clock3, color: colors.goldDeep, text: fmt(t.refund.pending, { amount }) };
    return { icon: TriangleAlert, color: colors.danger, text: fmt(t.refund.failed, { amount }) };
  };

  return (
    <View className={compact ? 'mt-1' : 'mt-3 rounded-xl border border-gold/50 bg-sand px-3.5 py-3'}>
      {!compact ? <Text className="mb-1 font-body-bold text-[13px] text-sandalwood">{t.refund.title}</Text> : null}
      {refunds.map((r) => {
        const l = line(r);
        const Icon = l.icon;
        return (
          <View key={r.id} className="flex-row items-start gap-1.5 py-0.5">
            <Icon size={13} color={l.color} style={{ marginTop: 3 }} />
            <Text className="flex-1 font-body-medium text-xs leading-[18px]" style={{ color: l.color }}>
              {l.text}
            </Text>
          </View>
        );
      })}
      {remaining > 0 ? (
        <View className="flex-row items-start gap-1.5 py-0.5">
          <RotateCcw size={13} color={colors.sandalwoodSoft} style={{ marginTop: 3 }} />
          <Text className="flex-1 font-body text-xs leading-[18px] text-sandalwood-soft">{fmt(t.refund.due, { amount: formatINR(remaining) })}</Text>
        </View>
      ) : null}
    </View>
  );
}
