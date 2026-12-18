import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { CalendarOff, Trash2 } from 'lucide-react-native';
import { addDaysISO, todayIST } from '@yagnika/shared';
import { Text } from '@/components/ui/AppText';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { MonthCalendar } from '@/components/ui/MonthCalendar';
import { Sheet } from '@/components/ui/Sheet';
import { Banner, BannerText, InlineLoader } from '@/components/ui/States';
import { Caption, Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { addDaysOff, myDaysOff, removeDaysOff } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useAsync } from '@/hooks/useAsync';
import { useI18n } from '@/providers/I18nProvider';

/** The Pandit's days off: no leads, alerts or new bookings on those days. */
export function DaysOffCard({ priestId }: { priestId: string }) {
  const { t, fmt, locale } = useI18n();
  const P = t.priest;
  const today = useMemo(() => todayIST(), []);
  const rows = useAsync(() => myDaysOff(priestId), [priestId]);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<string | null>(null);
  const [to, setTo] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const day = (iso: string) => formatDateL(`${iso}T12:00:00+05:30`, locale);
  // First tap sets the first day, second tap the last day (a tap before the first day starts again).
  const tapDay = (iso: string) => {
    if (!from || to || iso < from) {
      setFrom(iso);
      setTo(null);
    } else {
      setTo(iso);
    }
  };
  const last = to ?? from;

  const save = async () => {
    if (!from) return;
    setBusy('add');
    setError(null);
    try {
      await addDaysOff(from, to ?? from, note.trim() || null);
      haptic.success();
      setOpen(false);
      setFrom(null);
      setTo(null);
      setNote('');
      void rows.reload({ silent: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (id: string) => {
    setBusy(id);
    setError(null);
    try {
      await removeDaysOff(id);
      void rows.reload({ silent: true });
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card className="mt-4">
      <View className="mb-1 flex-row items-center">
        <CalendarOff size={18} color={colors.saffron} />
        <Overline className="ml-2">{P.daysOffTitle}</Overline>
      </View>
      <Caption className="mb-3">{P.daysOffHint}</Caption>
      {rows.loading && !rows.data ? (
        <InlineLoader />
      ) : (rows.data ?? []).length === 0 ? (
        <Caption className="mb-2">{P.daysOffNone}</Caption>
      ) : (
        (rows.data ?? []).map((r) => (
          <View key={r.id} className="mb-2 flex-row items-center justify-between rounded-xl border border-line bg-white px-3 py-2">
            <View className="flex-1 pr-2">
              <Text className="font-body-bold text-[14px] text-sandalwood">
                {r.starts_on === r.ends_on ? day(r.starts_on) : fmt(P.daysOffRange, { from: day(r.starts_on), to: day(r.ends_on) })}
              </Text>
              {r.note ? <Caption>{r.note}</Caption> : null}
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel={P.daysOffRemove} disabled={busy !== null} onPress={() => void remove(r.id)} hitSlop={8}>
              {busy === r.id ? <InlineLoader /> : <Trash2 size={18} color={colors.danger} />}
            </Pressable>
          </View>
        ))
      )}
      {error && !open ? (
        <Banner tone="error">
          <BannerText tone="error">{error}</BannerText>
        </Banner>
      ) : null}
      <Button
        title={P.daysOffAdd}
        variant="outline"
        className="mt-1"
        onPress={() => {
          setError(null);
          setOpen(true);
        }}
      />

      <Sheet visible={open} onClose={() => setOpen(false)} title={P.daysOffTitle}>
        <Caption className="mb-2 text-center">{P.daysOffPick}</Caption>
        <MonthCalendar
          value={from}
          min={today}
          max={addDaysISO(today, 365)}
          locale={locale}
          labels={{ prev: t.booking.prevMonth, next: t.booking.nextMonth }}
          onChange={tapDay}
          dayTone={(iso) => (from && last && iso > from && iso <= last ? 'festival' : null)}
        />
        {from ? (
          <Text className="mt-3 text-center font-body-bold text-[15px] text-sandalwood">
            {!to || to === from ? day(from) : fmt(P.daysOffRange, { from: day(from), to: day(to) })}
          </Text>
        ) : null}
        <Field label={P.daysOffNote} value={note} onChangeText={setNote} maxLength={200} />
        {error ? (
          <Banner tone="error">
            <BannerText tone="error">{error}</BannerText>
          </Banner>
        ) : null}
        <Button title={P.daysOffAdd} className="mt-2" loading={busy === 'add'} disabled={!from} onPress={() => void save()} />
        <Button title={t.common.cancel} variant="ghost" className="mt-2" onPress={() => setOpen(false)} />
      </Sheet>
    </Card>
  );
}
