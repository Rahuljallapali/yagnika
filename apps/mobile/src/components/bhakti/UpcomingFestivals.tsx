import { addDaysISO, FESTIVAL_NAMES, teluguCalendarDays, todayIST } from '@yagnika/shared';
import { router } from 'expo-router';
import { CalendarHeart, ChevronRight } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/AppText';
import { Card } from '@/components/ui/Card';
import { Overline } from '@/components/ui/Text';
import { formatDateL } from '@/i18n/format';
import { haptic } from '@/lib/haptics';
import { colors } from '@/lib/theme';
import { useI18n } from '@/providers/I18nProvider';

const HYDERABAD = { lat: 17.385, lng: 78.4867 };
const LOOK_AHEAD_DAYS = 120;
const SHOW = 5;

/** Home: the next few festivals, with a link to the full-year Panchangam. */
export function UpcomingFestivals({ coords }: { coords: { lat: number; lng: number } | null }) {
  const { t, locale } = useI18n();
  const { lat, lng } = coords ?? HYDERABAD;
  const today = useMemo(() => todayIST(), []);
  const upcoming = useMemo(
    () => teluguCalendarDays(today, addDaysISO(today, LOOK_AHEAD_DAYS), lat, lng).filter((d) => d.iso >= today && d.festivals.length > 0).slice(0, SHOW),
    [today, lat, lng],
  );
  const open = (params: Record<string, string>) => {
    haptic.tap();
    router.push({ pathname: '/bhakti', params: { section: 'panchangam', ...params } });
  };

  return (
    <Card className="mt-4">
      <View className="mb-2 flex-row items-center gap-1.5">
        <CalendarHeart size={15} color={colors.vermilion} />
        <Overline>{t.calendar.upcoming}</Overline>
      </View>
      {upcoming.map((d) => (
        <View key={d.iso} className="flex-row items-start border-b border-dashed border-line py-2">
          <Text className="w-[118px] font-body-semibold text-[13px] text-sandalwood">{formatDateL(new Date(`${d.iso}T12:00:00+05:30`), locale)}</Text>
          <Text className="flex-1 font-body-bold text-[13px] text-vermilion">{d.festivals.map((f) => FESTIVAL_NAMES[f][locale]).join(', ')}</Text>
        </View>
      ))}
      <Pressable
        accessibilityRole="link"
        onPress={() => open({ view: 'year' })}
        className="mt-3 flex-row items-center justify-center gap-1 rounded-full bg-saffron py-2.5 active:opacity-85">
        <Text className="font-body-bold text-[14px] text-white">{t.calendar.fullYear}</Text>
        <ChevronRight size={16} color={colors.white} />
      </Pressable>
    </Card>
  );
}
