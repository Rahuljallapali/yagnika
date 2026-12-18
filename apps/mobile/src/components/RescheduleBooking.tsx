import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarClock, Clock } from 'lucide-react-native';
import {
  addDaysISO,
  customMuhurat,
  formatTimeIST,
  MAX_BOOKING_DAYS_AHEAD,
  MUHURAT_QUALITY_LABELS,
  MUHURAT_REASON_LABELS,
  muhuratSlots,
  todayIST,
  type Booking,
  type MuhuratSlot,
} from '@yagnika/shared';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Badge, Card } from '@/components/ui/Card';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { Sheet } from '@/components/ui/Sheet';
import { TimeStepper } from '@/components/ui/TimeStepper';
import { Banner, BannerText, InlineLoader } from '@/components/ui/States';
import { Body, Caption, Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { rescheduleBooking } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const DAY_MS = 24 * 3600_000;
type Movable = Pick<Booking, 'id' | 'status' | 'priest_id' | 'scheduled_start' | 'scheduled_end' | 'reschedule_count'>;

/** The devotee changes the date and time once, more than 24 hours before the pooja. */
export function RescheduleBooking({ booking, onDone }: { booking: Movable; onDone: (message: string) => void }) {
  const { t, fmt, locale } = useI18n();
  const tr = t.tracker;
  const b = t.booking;
  const [open, setOpen] = useState(false);
  const [early, setEarly] = useState(false);
  const [place, setPlace] = useState<{ lat: number; lng: number } | null>(null);
  const today = useMemo(() => todayIST(), []);
  const lastDate = useMemo(() => addDaysISO(today, MAX_BOOKING_DAYS_AHEAD), [today]);
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState<MuhuratSlot | null>(null);
  const [slotIsOwn, setSlotIsOwn] = useState(false);
  const [ownTime, setOwnTime] = useState('09:00');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const duration = Math.max(30, Math.round((Date.parse(booking.scheduled_end) - Date.parse(booking.scheduled_start)) / 60000));
  const movable = booking.status === 'PENDING' || booking.status === 'ACCEPTED';

  useEffect(() => {
    const check = () => setEarly(Date.parse(booking.scheduled_start) - Date.now() > DAY_MS);
    check();
    const timer = setInterval(check, 60_000);
    return () => clearInterval(timer);
  }, [booking.scheduled_start]);

  const muhurat = useMemo(() => (open && place ? muhuratSlots(date, duration, place.lat, place.lng) : null), [open, place, date, duration]);
  const own = useMemo(() => (open && place ? customMuhurat(date, ownTime, duration, place.lat, place.lng).slot : null), [open, place, date, ownTime, duration]);
  const reasonText = (s: MuhuratSlot) => {
    const label = MUHURAT_REASON_LABELS[locale][s.reasonCode];
    if (s.reasonCode === 'RAHU' && muhurat) return `${label} (${formatTimeIST(muhurat.panchang.rahuKaal.start)} – ${formatTimeIST(muhurat.panchang.rahuKaal.end)})`;
    return label;
  };
  const pick = (s: MuhuratSlot | null, isOwn = false) => {
    setSlot(s);
    setSlotIsOwn(isOwn);
  };

  if (!movable || !early) return null;
  if (booking.reschedule_count >= 1) return <Caption className="mb-3 text-center">{tr.changeUsed}</Caption>;

  const openSheet = async () => {
    setOpen(true);
    setError(null);
    pick(null);
    if (place) return;
    const { data } = await supabase.from('booking_private').select('lat, lng').eq('booking_id', booking.id).maybeSingle();
    // Without the address, the muhurat is worked out for Hyderabad (the helpers' default).
    setPlace(data && data.lat != null && data.lng != null ? { lat: Number(data.lat), lng: Number(data.lng) } : { lat: 17.385, lng: 78.4867 });
  };

  const save = async () => {
    if (!slot) return;
    setBusy(true);
    setError(null);
    const label = `${slot.label} · ${slotIsOwn ? 'Time chosen by devotee' : slot.quality === 'AUSPICIOUS' ? slot.reason : 'Shubha samay'}`.slice(0, 120);
    try {
      const after = await rescheduleBooking(booking.id, slot.start.toISOString(), label);
      haptic.success();
      const when = { date: formatDateL(slot.start, locale), time: formatTimeIST(slot.start) };
      setOpen(false);
      onDone(fmt(booking.priest_id && after.priest_id !== booking.priest_id ? tr.changedNewPandit : tr.changedKept, when));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Button title={tr.changeTime} icon={CalendarClock} variant="outline" className="mb-3" onPress={() => void openSheet()} />
      <Sheet visible={open} onClose={() => setOpen(false)} title={tr.changeTitle}>
        <Body className="mb-3 text-sandalwood-soft">{tr.changeText}</Body>
        {!muhurat ? (
          <View className="items-center py-6">
            <InlineLoader />
          </View>
        ) : (
          <View>
            <MonthCalendar
              value={date}
              min={today}
              max={lastDate}
              locale={locale}
              labels={{ prev: b.prevMonth, next: b.nextMonth }}
              onChange={(iso) => {
                setDate(iso);
                pick(null);
              }}
            />
            <Overline className="mb-2 mt-3">{b.suggestedTimes}</Overline>
            <View className="flex-row flex-wrap justify-between">
              {muhurat.slots.map((s) => {
                const selected = !slotIsOwn && slot?.time === s.time;
                const disabled = !s.selectable;
                return (
                  <Pressable
                    key={s.time}
                    disabled={disabled}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected, disabled }}
                    onPress={() => {
                      haptic.tap();
                      pick(s);
                    }}
                    className="mb-2 w-[48.5%] rounded-2xl border-2 p-3"
                    style={{
                      borderColor: selected ? colors.saffron : colors.line,
                      backgroundColor: selected ? colors.sand : disabled ? '#F5F0E6' : colors.white,
                      opacity: disabled ? 0.7 : 1,
                    }}>
                    <Text className="font-body-bold text-[15px]" style={{ color: disabled ? colors.muted : colors.sandalwood }}>
                      {formatTimeIST(s.start)}
                    </Text>
                    <View className="mt-1">
                      {s.quality === 'AUSPICIOUS' ? (
                        <Badge label={MUHURAT_QUALITY_LABELS[locale].AUSPICIOUS} tone="success" />
                      ) : s.quality === 'AVOID' ? (
                        <Badge label={MUHURAT_QUALITY_LABELS[locale].AVOID} tone="danger" />
                      ) : (
                        <Badge label={MUHURAT_QUALITY_LABELS[locale].GOOD} tone="gold" />
                      )}
                    </View>
                    <Text numberOfLines={2} className="mt-1 font-body text-[11px] leading-4" style={{ color: s.quality === 'AVOID' ? colors.danger : colors.sandalwoodSoft }}>
                      {disabled && s.quality !== 'AVOID' ? t.bookApp.needsNotice : reasonText(s)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Card className="mt-1" style={slotIsOwn ? { borderColor: colors.saffron, borderWidth: 2, backgroundColor: colors.sand } : undefined}>
              <View className="mb-2 flex-row items-center">
                <Clock size={18} color={colors.saffron} />
                <Text className="ml-2 font-body-bold text-[15px] text-sandalwood">{b.ownTime}</Text>
              </View>
              <TimeStepper
                value={ownTime}
                onChange={(v) => {
                  setOwnTime(v);
                  if (slotIsOwn) pick(null);
                }}
                labels={{ hour: t.bookApp.hour, minute: t.bookApp.minute, am: t.bookApp.am, pm: t.bookApp.pm, more: t.bookApp.increase, less: t.bookApp.decrease }}
              />
              {own ? (
                <Text className="mt-2 text-center font-body text-[13px]" style={{ color: !own.selectable || own.quality === 'AVOID' ? colors.danger : colors.success }}>
                  {own.label} · {!own.selectable ? b.ownTimeOutside : own.quality === 'AVOID' ? fmt(b.ownTimeWarn, { reason: reasonText(own) }) : reasonText(own)}
                </Text>
              ) : null}
              <Button
                title={slotIsOwn ? b.ownTimeChosen : b.useThisTime}
                variant="outline"
                className="mt-3"
                disabled={!own || !own.selectable}
                onPress={() => own && pick(own, true)}
              />
            </Card>
            {slot ? (
              <Text className="mt-3 text-center font-body-bold text-[15px] text-sandalwood">
                {fmt(tr.changeNewTime, { date: formatDateL(slot.start, locale), time: formatTimeIST(slot.start) })}
              </Text>
            ) : null}
          </View>
        )}
        {error ? (
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        ) : null}
        <Button title={tr.changeSave} className="mt-3" loading={busy} disabled={!slot} onPress={() => void save()} />
        <Button title={t.common.cancel} variant="ghost" className="mt-2" onPress={() => setOpen(false)} />
      </Sheet>
    </>
  );
}
