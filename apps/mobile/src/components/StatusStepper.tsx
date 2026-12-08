import { BOOKING_FLOW, BOOKING_STATUS_META_I18N, bookingStep, formatTimeIST, type Booking, type BookingStatus } from '@yagnika/shared';
import { Check } from 'lucide-react-native';
import { View } from 'react-native';

import { Diya } from './brand/Diya';
import { Text } from './ui/AppText';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const stampFor = (b: Pick<Booking, 'created_at' | 'accepted_at' | 'en_route_at' | 'started_at' | 'completed_at'>, s: BookingStatus) =>
  ({
    PENDING: b.created_at,
    ACCEPTED: b.accepted_at,
    PRIEST_EN_ROUTE: b.en_route_at,
    IN_PROGRESS: b.started_at,
    COMPLETED: b.completed_at,
    CANCELLED: null,
  })[s];

/** Vertical lifecycle stepper; the current step carries the glowing diya. */
export function StatusStepper({ booking, audience = 'devotee' }: { booking: Booking; audience?: 'devotee' | 'priest' }) {
  const { t, locale } = useI18n();
  const SHORT: Record<BookingStatus, string> = {
    PENDING: t.stepper.requested,
    ACCEPTED: t.stepper.accepted,
    PRIEST_EN_ROUTE: t.stepper.onTheWay,
    IN_PROGRESS: t.stepper.inProgress,
    COMPLETED: t.stepper.completed,
    CANCELLED: t.stepper.cancelled,
  };
  const META = BOOKING_STATUS_META_I18N[locale];
  const current = bookingStep(booking.status);
  return (
    <View>
      {BOOKING_FLOW.map((s, i) => {
        const done = current > i || booking.status === 'COMPLETED';
        const active = current === i && booking.status !== 'COMPLETED';
        const stamp = stampFor(booking, s);
        const last = i === BOOKING_FLOW.length - 1;
        return (
          <View key={s} className="flex-row">
            <View className="w-12 items-center">
              {active ? (
                <View style={{ marginTop: -10, marginBottom: -10 }}>
                  <Diya size={26} />
                </View>
              ) : (
                <View
                  className="h-7 w-7 items-center justify-center rounded-full border-2"
                  style={{ backgroundColor: done ? colors.saffron : colors.parchment, borderColor: done ? colors.saffron : colors.line }}>
                  {done ? <Check size={14} color={colors.white} strokeWidth={3} /> : null}
                </View>
              )}
              {!last ? <View style={{ flex: 1, width: 2, minHeight: 22, backgroundColor: done ? colors.saffron : colors.line }} /> : null}
            </View>
            <View className="flex-1 pb-4 pl-1">
              <Text className="font-body-bold text-[14px]" style={{ color: active ? colors.saffronDark : done ? colors.sandalwood : colors.muted }}>
                {active ? META[s].label : SHORT[s]}
              </Text>
              {active ? (
                <Text className="font-body text-xs leading-4 text-sandalwood-soft">{audience === 'devotee' ? META[s].devoteeHint : META[s].priestHint}</Text>
              ) : null}
              {stamp && (done || active) ? <Text className="font-body text-[11px] text-muted">{formatTimeIST(stamp)}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
